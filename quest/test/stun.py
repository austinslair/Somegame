import socket, sys      # a make-believe address book for far.sh: tells whoever asks what their address looks like
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.bind((sys.argv[1], int(sys.argv[2])))
while True:
    d, a = s.recvfrom(999)
    if len(d) < 20: continue
    k = bytes.fromhex('2112a442'); ip = bytes(x ^ y for x, y in zip(socket.inet_aton(a[0]), k)); s.sendto(b'\x01\x01\x00\x0c' + d[4:20] + b'\x00\x20\x00\x08\x00\x01' + (a[1] ^ 0x2112).to_bytes(2, 'big') + ip, a)
