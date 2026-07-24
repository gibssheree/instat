import http.server
import socketserver
import json
import sys
import os

PORT = 8000

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/api/log':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                data = json.loads(post_data)
                message = data.get('message', '')
                # Use ANSI colors for visibility if supported, or just plain text
                print(f"\033[92m[CLIENT LOG]\033[0m {message}")
                sys.stdout.flush()
                
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'status': 'ok'}).encode('utf-8'))
            except Exception as e:
                print(f"Error processing log: {e}")
                self.send_response(400)
                self.end_headers()
        else:
            self.send_error(404)

print(f"Serving at http://localhost:{PORT}")
print("Open your browser to this URL.")
print("Client-side logs will appear below:")
print("-" * 40)

# Allow reuse of address to avoid "Address already in use" errors on restart
socketserver.TCPServer.allow_reuse_address = True

with socketserver.TCPServer(("", PORT), Handler) as httpd:
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
