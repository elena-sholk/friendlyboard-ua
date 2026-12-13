import http.server
import socketserver
import webbrowser
import os

PORT = 8000

# Переходимо в папку, де лежить сам скрипт
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class Handler(http.server.SimpleHTTPRequestHandler):
    pass

print(f"FriendlyBoard UA запущено на http://localhost:{PORT}")
print("Не закривайте це чорне вікно, поки користуєтесь дошкою.")

# Автоматично відкриваємо дошку в браузері
webbrowser.open(f"http://localhost:{PORT}/index.html")

with socketserver.TCPServer(("", PORT), Handler) as httpd:
    httpd.serve_forever()