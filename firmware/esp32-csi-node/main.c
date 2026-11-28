/* Frequency Translator CSI node, ESP32-S3.
 *
 * Complete firmware, written against the Espressif esp-csi example
 * examples/get-started/csi_recv_router/main/app_main.c and the ESP-IDF
 * v5.4 ESP32-S3 Wi-Fi guide, section "Wi-Fi Channel State Information".
 *
 * What it does:
 *  - joins your own WiFi network as a station, using the standard
 *    protocol_examples_common helper, configured in menuconfig
 *  - enables CSI capture on packets from your own router, LLTF only,
 *    which is the upstream example choice for router compatibility
 *  - parses each CSI frame in the callback: subcarrier count, RSSI,
 *    channel, and amplitude per subcarrier, then hands the frame to
 *    a sender task through a queue, never blocking the Wi-Fi task
 *  - pings your router so it keeps sending packets to measure, the
 *    same trigger the upstream example uses
 *  - streams one compact JSON frame per CSI packet over UDP to the
 *    host and port set in menuconfig, so the Frequency Translator
 *    app can read it through the small bridge in tools/csi_bridge.py
 *
 * What it never does:
 *  - identify who moved, pose, or see strangers through walls
 *  - run on a network you do not own, or without consent from
 *    everyone in the room
 *
 * Status: NOT tested on real hardware yet. ESP-IDF is not installed
 * on the machine this was written on, so this file has not been
 * compiled with idf.py here. It was checked by careful review
 * against the upstream example source, and the parsing logic has a
 * host-side mirror test in tests/test-csi-frame.js. Build it on a
 * machine with ESP-IDF v5.4, flash it to a real ESP32-S3 board, and
 * watch the serial log before trusting any reading. See SETUP.md.
 */

#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <unistd.h>
#include <math.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/queue.h"
#include "nvs_flash.h"
#include "esp_mac.h"
#include "esp_log.h"
#include "esp_wifi.h"
#include "esp_netif.h"
#include "esp_event.h"
#include "esp_timer.h"
#include "lwip/inet.h"
#include "lwip/netdb.h"
#include "lwip/sockets.h"
#include "ping/ping_sock.h"
#include "protocol_examples_common.h"

static const char *TAG = "ft-csi-node";

/* LLTF only, 20 MHz: 64 subcarriers, 128 bytes of CSI data. The
 * firmware never asks for more than this, so the frame struct stays
 * small and fits in a FreeRTOS queue item. */
#define FT_CSI_MAX_SUB 64
#define FT_CSI_QUEUE_LEN 8
#define FT_CSI_JSON_LEN 2048

/* One parsed CSI frame. Amplitudes only: the app scores motion from
 * amplitude change, so phase is not sent. Keeping phase out also
 * keeps each UDP datagram small. */
typedef struct {
    uint32_t seq;
    uint32_t ts_ms;
    int8_t rssi;
    uint8_t channel;
    uint8_t n_sub;
    uint16_t amp[FT_CSI_MAX_SUB];
} ft_csi_frame_t;

static QueueHandle_t s_frame_queue = NULL;
static uint32_t s_seq = 0;
static uint32_t s_dropped = 0;

/* Parse one CSI buffer into amplitudes. buf holds signed bytes,
 * imaginary part first, real part second, per subcarrier, in the
 * order LLTF, then HT-LTF, then STBC-HT-LTF. We only enable LLTF,
 * so buf is the LLTF block only. Returns the subcarrier count.
 * On ESP32-S3, when first_word_invalid is true, the first four
 * bytes are invalid due to a hardware limitation, so the first two
 * subcarriers are reported as zero instead of garbage. */
static uint8_t ft_parse_csi(const int8_t *buf, int16_t len, bool first_word_invalid, uint16_t *amp_out) {
    if (!buf || len < 2 || !amp_out) return 0;
    int n = len / 2;
    if (n > FT_CSI_MAX_SUB) n = FT_CSI_MAX_SUB;
    for (int i = 0; i < n; i++) {
        int im = buf[2 * i];
        int re = buf[2 * i + 1];
        int mag2 = im * im + re * re;
        amp_out[i] = (uint16_t)(sqrt((double)mag2) + 0.5);
    }
    if (first_word_invalid && n >= 2) {
        amp_out[0] = 0;
        amp_out[1] = 0;
    }
    return (uint8_t)n;
}

/* CSI callback. Runs from the Wi-Fi task, so it does no slow work:
 * it parses the frame, copies it into a queue item, and returns.
 * Packets not from our own router are dropped, using the same
 * MAC check as the upstream example. */
static void wifi_csi_rx_cb(void *ctx, wifi_csi_info_t *info) {
    if (!info || !info->buf || !s_frame_queue) return;
    if (ctx && memcmp(info->mac, ctx, 6) != 0) return;

    ft_csi_frame_t frame;
    memset(&frame, 0, sizeof(frame));
    frame.n_sub = ft_parse_csi(info->buf, info->len, info->first_word_invalid, frame.amp);
    if (frame.n_sub == 0) return;
    frame.seq = s_seq++;
    frame.ts_ms = (uint32_t)(esp_timer_get_time() / 1000);
    frame.rssi = info->rx_ctrl.rssi;
    frame.channel = (uint8_t)info->rx_ctrl.channel;

    if (xQueueSend(s_frame_queue, &frame, 0) != pdPASS) {
        s_dropped++;
    }
}

/* Format one frame as a single line of JSON and send it as one UDP
 * datagram. Example:
 * {"v":1,"node":"ft-csi-01","seq":123,"ts":45678,"rssi":-42,
 *  "channel":6,"n":64,"amp":[12,15,14,...]}
 * The bridge in tools/csi_bridge.py reads this exact shape, and
 * tests/test-csi-frame.js parses it on the host side. */
static int ft_frame_to_json(const ft_csi_frame_t *frame, char *out, size_t out_len) {
    int used = snprintf(out, out_len,
        "{\"v\":1,\"node\":\"%s\",\"seq\":%lu,\"ts\":%lu,\"rssi\":%d,"
        "\"channel\":%u,\"n\":%u,\"amp\":[",
        CONFIG_FT_NODE_ID,
        (unsigned long)frame->seq, (unsigned long)frame->ts_ms,
        (int)frame->rssi, (unsigned)frame->channel, (unsigned)frame->n_sub);
    if (used < 0 || (size_t)used >= out_len) return -1;
    for (int i = 0; i < frame->n_sub; i++) {
        int w = snprintf(out + used, out_len - used, "%s%u",
                         i ? "," : "", (unsigned)frame->amp[i]);
        if (w < 0 || (size_t)w >= out_len - used) return -1;
        used += w;
    }
    int tail = snprintf(out + used, out_len - used, "]}\n");
    if (tail < 0 || (size_t)tail >= out_len - used) return -1;
    return used + tail;
}

static void csi_udp_sender_task(void *arg) {
    (void)arg;
    int sock = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
    if (sock < 0) {
        ESP_LOGE(TAG, "UDP socket failed, sender task stopping");
        vTaskDelete(NULL);
        return;
    }
    struct sockaddr_in dest = {0};
    dest.sin_family = AF_INET;
    dest.sin_port = htons((uint16_t)CONFIG_FT_CSI_UDP_PORT);
    dest.sin_addr.s_addr = inet_addr(CONFIG_FT_CSI_UDP_HOST);
    ESP_LOGI(TAG, "CSI UDP target %s:%d, node id %s",
             CONFIG_FT_CSI_UDP_HOST, CONFIG_FT_CSI_UDP_PORT, CONFIG_FT_NODE_ID);

    char *json = malloc(FT_CSI_JSON_LEN);
    if (!json) {
        ESP_LOGE(TAG, "No memory for JSON buffer, sender task stopping");
        close(sock);
        vTaskDelete(NULL);
        return;
    }
    ft_csi_frame_t frame;
    uint32_t sent = 0;
    while (1) {
        if (xQueueReceive(s_frame_queue, &frame, portMAX_DELAY) != pdPASS) continue;
        int len = ft_frame_to_json(&frame, json, FT_CSI_JSON_LEN);
        if (len < 0) continue;
        sendto(sock, json, len, 0, (struct sockaddr *)&dest, sizeof(dest));
        sent++;
        if (sent % 200 == 0) {
            ESP_LOGI(TAG, "Sent %lu CSI frames, dropped %lu (queue full)",
                     (unsigned long)sent, (unsigned long)s_dropped);
        }
    }
}

/* CSI setup, following the upstream csi_recv_router example. Only
 * LLTF subcarriers are selected, in order to ensure compatibility
 * of routers. The callback gets our router BSSID as its context,
 * so it only accepts packets from our own router. */
static void wifi_csi_init(void) {
    wifi_csi_config_t csi_config = {
        .lltf_en = true,
        .htltf_en = false,
        .stbc_htltf2_en = false,
        .ltf_merge_en = true,
        .channel_filter_en = true,
        .manu_scale = true,
        .shift = true,
    };
    static wifi_ap_record_t s_ap_info = {0};
    ESP_ERROR_CHECK(esp_wifi_sta_get_ap_info(&s_ap_info));
    ESP_ERROR_CHECK(esp_wifi_set_csi_config(&csi_config));
    ESP_ERROR_CHECK(esp_wifi_set_csi_rx_cb(wifi_csi_rx_cb, s_ap_info.bssid));
    ESP_ERROR_CHECK(esp_wifi_set_csi(true));
    ESP_LOGI(TAG, "CSI on, LLTF only, router BSSID " MACSTR, MAC2STR(s_ap_info.bssid));
}

/* Ping the router so it keeps sending packets to measure. Same
 * trigger as the upstream example: an endless ping session at
 * CONFIG_FT_CSI_PING_HZ per second, 1 byte packets, target is the
 * gateway address from DHCP. */
static esp_err_t wifi_ping_router_start(void) {
    static esp_ping_handle_t ping_handle = NULL;
    esp_ping_config_t ping_config = ESP_PING_DEFAULT_CONFIG();
    ping_config.count = 0;
    ping_config.interval_ms = 1000 / CONFIG_FT_CSI_PING_HZ;
    ping_config.task_stack_size = 3072;
    ping_config.data_size = 1;
    esp_netif_ip_info_t local_ip;
    ESP_ERROR_CHECK(esp_netif_get_ip_info(esp_netif_get_handle_from_ifkey("WIFI_STA_DEF"), &local_ip));
    ESP_LOGI(TAG, "Got IP " IPSTR ", gateway " IPSTR,
             IP2STR(&local_ip.ip), IP2STR(&local_ip.gw));
    ping_config.target_addr.u_addr.ip4.addr = ip4_addr_get_u32(&local_ip.gw);
    ping_config.target_addr.type = ESP_IPADDR_TYPE_V4;
    esp_ping_callbacks_t cbs = {0};
    ESP_ERROR_CHECK(esp_ping_new_session(&ping_config, &cbs, &ping_handle));
    ESP_ERROR_CHECK(esp_ping_start(ping_handle));
    return ESP_OK;
}

void app_main(void) {
    ESP_LOGI(TAG, "Frequency Translator CSI node, node id %s", CONFIG_FT_NODE_ID);
    ESP_LOGI(TAG, "Own home, own network, consent from everyone in the room.");
    ESP_LOGI(TAG, "Calibrate 60 seconds, empty room, before trusting any reading.");

    ESP_ERROR_CHECK(nvs_flash_init());
    ESP_ERROR_CHECK(esp_netif_init());
    ESP_ERROR_CHECK(esp_event_loop_create_default());

    /* Joins your own Wi-Fi network. SSID and password come from
     * menuconfig, Example Connection Configuration. */
    ESP_ERROR_CHECK(example_connect());

    s_frame_queue = xQueueCreate(FT_CSI_QUEUE_LEN, sizeof(ft_csi_frame_t));
    if (!s_frame_queue) {
        ESP_LOGE(TAG, "CSI frame queue failed, stopping");
        return;
    }
    if (xTaskCreate(csi_udp_sender_task, "csi_udp", 4096, NULL, 5, NULL) != pdPASS) {
        ESP_LOGE(TAG, "CSI sender task failed, stopping");
        return;
    }

    wifi_csi_init();
    ESP_ERROR_CHECK(wifi_ping_router_start());
    ESP_LOGI(TAG, "CSI node running. Pinging router at %d Hz.", CONFIG_FT_CSI_PING_HZ);
}
