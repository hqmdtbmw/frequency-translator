/* ESP32-S3 CSI node, stub.
 *
 * This is a structure sketch, not a complete build. Finish it against the
 * Espressif esp-csi examples for your exact ESP-IDF version, ESP-IDF 5.4
 * or later, with esp_wifi_sensing v0.1.0 and esp-radar 0.3.3 or later.
 *
 * What it does when finished:
 *  - joins your own WiFi network as a station
 *  - enables CSI capture on received packets
 *  - sends CSI amplitude and phase per subcarrier over UDP
 *  - the app calibrates on an empty room for 60 seconds, then watches
 *    for motion as a change from that baseline
 *
 * What it never does:
 *  - identify who moved, pose, or see strangers through walls
 *  - run on a network you do not own, or without consent from
 *    everyone in the room
 *
 * The same motion logic, in JavaScript, lives in src/wifi.js,
 * function csiMotionScore, so the app and the firmware agree.
 */

#include <stdio.h>
#include <string.h>
#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_log.h"
#include "nvs_flash.h"

static const char *TAG = "ft-csi-node";

/* Called for every received WiFi packet when CSI is enabled.
 * csi_data holds per-subcarrier amplitude and phase.
 * Real code: parse it, timestamp it, send it over UDP, then return.
 * Do not block here. Do not log every packet, it will flood serial. */
static void csi_callback(void *ctx, wifi_csi_info_t *info) {
    (void)ctx;
    if (!info || !info->buf) return;
    /* TODO: copy info->buf, info->len, and info->rx_ctrl, then send
     * them as one UDP datagram to the Frequency Translator app.
     * 64 subcarriers typical, up to 192 I/Q entries, about 20 Hz. */
    (void)info;
}

void app_main(void) {
    ESP_LOGI(TAG, "Frequency Translator CSI node, stub");
    ESP_LOGI(TAG, "Finish this against the esp-csi examples before use.");
    ESP_LOGI(TAG, "Calibrate 60 seconds, empty room, before trusting any reading.");

    /* TODO, in order:
     *  1. nvs_flash_init
     *  2. esp_netif_init, esp_event_loop_create_default
     *  3. wifi_init_config_default, esp_wifi_init
     *  4. set mode to STA, set your own SSID and password
     *  5. esp_wifi_start, esp_wifi_connect
     *  6. esp_wifi_set_csi_config, esp_wifi_set_csi_rx_cb(csi_callback, NULL),
     *     esp_wifi_set_csi(true)
     *  7. open a UDP socket to the app, send CSI frames with timestamps
     */
}
