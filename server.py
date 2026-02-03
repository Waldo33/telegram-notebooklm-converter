#!/usr/bin/env python3
"""
Простой HTTP сервер для тестирования PWA
Запуск из корня проекта: python3 server.py
"""

import http.server
import socketserver
import os

PORT = 8001

class MyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # CORS headers для локальной разработки
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        # Service Worker headers
        self.send_header('Service-Worker-Allowed', '/')
        super().end_headers()

    def do_GET(self):
        # Правильные MIME типы
        if self.path.endswith('.js'):
            self.send_response(200)
            self.send_header('Content-type', 'application/javascript')
            self.end_headers()
            with open(self.path[1:], 'rb') as f:
                self.wfile.write(f.read())
        elif self.path.endswith('.json'):
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            with open(self.path[1:], 'rb') as f:
                self.wfile.write(f.read())
        else:
            super().do_GET()

if __name__ == '__main__':
    # Убеждаемся, что работаем из папки со скриптом
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)
    
    with socketserver.TCPServer(("", PORT), MyHTTPRequestHandler) as httpd:
        print(f"\n🚀 Сервер запущен из: {script_dir}")
        print(f"📱 Откройте: http://localhost:{PORT}")
        print(f"💡 Для установки PWA используйте Chrome/Edge")
        print(f"⚡ Нажмите Ctrl+C для остановки\n")
        
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n\n✅ Сервер остановлен")
            pass

