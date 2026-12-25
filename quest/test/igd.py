import http.server, re, socket, struct, subprocess, sys, threading      # a make-believe router that opens the door when asked politely (UPnP)
ext = sys.argv[1]; me = '192.168.1.1'
def say(*a): print('router:', *a, flush=True)
def find():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(('', 1900)); s.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, socket.inet_aton('239.255.255.250') + socket.inet_aton(me))
    while True:
        d, a = s.recvfrom(2000)
        if b'InternetGatewayDevice:1' in d: s.sendto(f'HTTP/1.1 200 OK\r\nST: urn:schemas-upnp-org:device:InternetGatewayDevice:1\r\nLocation: http://{me}:5000/root.xml\r\n\r\n'.encode(), a)
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def out(self, b, code=200): self.send_response(code); self.send_header('Transfer-Encoding', 'chunked'); self.end_headers(); b = b.encode(); self.wfile.write(b''.join(b'%x\r\n%s\r\n' % (len(b[i:i + 100]), b[i:i + 100]) for i in range(0, len(b), 100)) + b'0\r\n\r\n'); self.close_connection = True
    def do_GET(self): self.out('<root><device><serviceList><service><serviceType>urn:schemas-upnp-org:service:WANIPConnection:1</serviceType><controlURL>/ctl/ip</controlURL></service></serviceList></device></root>')
    def do_POST(self):
        b = self.rfile.read(int(self.headers['Content-Length'])).decode(); act = self.headers['SOAPAction'].strip('"').split('#')[1]; g = lambda k: re.search(f'<{k}>(.*?)</{k}>', b).group(1)
        if act == 'GetExternalIPAddress': return self.out(f'<NewExternalIPAddress>{ext}</NewExternalIPAddress>')
        if act == 'AddPortMapping' and g('NewLeaseDuration') != '0': return self.out('<errorCode>725</errorCode>', 500)
        if act == 'AddPortMapping': r = subprocess.run(['nft', f"table ip u {{ chain p {{ type nat hook prerouting priority -100; iifname \"w0\" udp dport {int(g('NewExternalPort'))} dnat to {g('NewInternalClient')}:{int(g('NewInternalPort'))}; }}; }}"]); say('opened', g('NewExternalPort'), 'to', g('NewInternalClient'), r.returncode)
        if act == 'DeletePortMapping': subprocess.run(['nft', 'delete table ip u']); say('shut', g('NewExternalPort'))
        self.out(f'<u:{act}Response/>')
threading.Thread(target=find, daemon=True).start(); http.server.ThreadingHTTPServer((me, 5000), H).serve_forever()
