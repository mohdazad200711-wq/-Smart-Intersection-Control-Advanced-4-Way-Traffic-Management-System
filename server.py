import http.server
import socketserver
import json
import os
from urllib.parse import urlparse
from datetime import datetime

PORT = 8000
DATASET_FILE = "traffic_dataset.json"

class SmartTrafficHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        if self.path == '/api/dataset':
            dataset = self.get_dataset()
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(dataset).encode())
        else:
            return super().do_GET()

    def do_POST(self):
        if self.path == '/api/timing':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data)
            
            n = int(data.get('vehicleCount', 0))
            t_min = 10
            t_v = 2
            
            green_duration = t_min + (n * t_v)
            equation_str = f"Gd = {t_min} + ({n} * {t_v})"
            
            response = {
                "success": True,
                "greenDuration": green_duration,
                "equation": equation_str,
                "timestamp": datetime.now().strftime("%H:%M:%S")
            }
            
            # Log to dataset
            self.log_to_dataset(n, green_duration)
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())

    def log_to_dataset(self, n, gd):
        dataset = self.get_dataset()
        entry = {
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "vehicleCount": n,
            "greenDuration": gd
        }
        dataset.append(entry)
        # Keep last 50 entries to avoid file bloating
        if len(dataset) > 50:
            dataset = dataset[-50:]
            
        with open(DATASET_FILE, 'w') as f:
            json.dump(dataset, f, indent=4)

    def get_dataset(self):
        if not os.path.exists(DATASET_FILE):
            return []
        try:
            with open(DATASET_FILE, 'r') as f:
                return json.load(f)
        except:
            return []

if __name__ == "__main__":
    with socketserver.TCPServer(("", PORT), SmartTrafficHandler) as httpd:
        print(f"Smart Traffic Backend running at http://localhost:{PORT}")
        httpd.serve_forever()
