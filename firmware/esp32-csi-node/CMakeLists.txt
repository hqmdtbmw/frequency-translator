# Frequency Translator CSI node, ESP32-S3, ESP-IDF v5.4.
# The protocol_examples_common component provides example_connect(),
# which joins Wi-Fi using the SSID and password from menuconfig.
cmake_minimum_required(VERSION 3.16)
set(EXTRA_COMPONENT_DIRS $ENV{IDF_PATH}/examples/common_components/protocol_examples_common)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(ft-csi-node)
