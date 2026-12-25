# Make-believe houses, each with its own router, and an internet between them (needs root and network namespaces). usage: far.sh <far program> <work folder> <case name> <house kinds...>   kinds: cone, hard, upnp
F=$1; D=$2/far-$3; T=$3; shift 3; rm -rf $D; mkdir -p $D; H=$(cd $(dirname $0); pwd); N=0; P=()
ns() { ip netns exec "$@"; }; I=i$T; ip netns add $I; ns $I ip link set lo up; ns $I ip link add net0 type bridge; ns $I ip link set net0 up; ns $I ip addr add 5.5.0.10/24 dev net0; ns $I ip addr add 5.5.0.11/24 dev net0
ns $I python3 -I $H/stun.py 5.5.0.10 19302 & P+=($!); ns $I python3 -I $H/stun.py 5.5.0.11 3478 & P+=($!)
for kind in "$@"; do N=$((N + 1)); R=r$T$N; M=h$T$N; ip netns add $R; ip netns add $M; mkdir -p /etc/netns/$M; printf '5.5.0.10 stun.l.google.com\n5.5.0.11 stun.cloudflare.com\n' > /etc/netns/$M/hosts
  ip link add w0 netns $R type veth peer name p$N netns $I; ns $I ip link set p$N master net0 up; ip link add l0 netns $R type veth peer name wlan0 netns $M; ns $R ip link set lo up; ns $M ip link set lo up
  ns $R ip addr add 5.5.0.$N/24 dev w0; ns $R ip link set w0 up; ns $R ip addr add 192.168.1.1/24 dev l0; ns $R ip link set l0 up; ns $M ip addr add 192.168.1.$((10 + N))/24 dev wlan0; ns $M ip link set wlan0 up; ns $M ip route add default via 192.168.1.1
  ns $R sh -c 'echo 1 > /proc/sys/net/ipv4/ip_forward'; W=""; [ $kind = hard ] && W="random,fully-random"
  ns $R nft -f - <<X
table ip n {
chain outw { type nat hook postrouting priority 100; oifname "w0" masquerade $W; }
chain inw { type filter hook input priority 0; iifname "w0" drop; }
chain pass { type filter hook forward priority 0; iifname "w0" ct state established,related accept; iifname "w0" ct status dnat accept; iifname "w0" drop; }
}
X
  if [ $kind = upnp ]; then ns $R python3 -I $H/igd.py 5.5.0.$N > $D/igd$N & P+=($!); fi; done
sleep .4; Q=(); for i in $(seq $N); do j=1; [ $i = 1 ] && j=2; ns h$T$i $F $i 11 $D/c$j $D/c$i > $D/o$i 2>&1 & Q+=($!); done
for q in "${Q[@]}"; do wait $q; done; echo "== $T: $*"; cat $D/o*; cat $D/igd* 2>/dev/null; kill "${P[@]}" 2>/dev/null; for i in $(seq $N); do ip netns del r$T$i; ip netns del h$T$i; rm -r /etc/netns/h$T$i; done; ip netns del $I
