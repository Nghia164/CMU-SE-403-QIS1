// Dùng chung @masm/api-client (frontend/api-client) với web và admin.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const apiClient = path.resolve(__dirname, '../api-client');

config.watchFolders = [...(config.watchFolders ?? []), apiClient];
// Gói api-client import openapi-fetch: tìm trong node_modules của mobile để không phải cài riêng cho api-client.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
// Trỏ thẳng tới thư mục nguồn thay vì dựa vào liên kết trong node_modules (npm tạo liên kết kiểu POSIX hỏng trên Windows).
config.resolver.extraNodeModules = { ...(config.resolver.extraNodeModules ?? {}), '@masm/api-client': apiClient };

module.exports = config;
