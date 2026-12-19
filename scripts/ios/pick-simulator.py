"""Print the UDID of the newest available simulator for a device family.

Usage: xcrun simctl list devices available -j | python3 pick-simulator.py iphone|iphone-max|ipad

iphone: the medium Dynamic Island iPhone Pro (App Store Connect's 1206x2622 iPhone
screenshots); iphone-max: the Pro Max; ipad: the 13-inch iPad Pro (the iPad screenshot
size App Store Connect requires).
"""
import json
import sys

MATCHERS = {
    "iphone": lambda n: n.startswith("iPhone") and "Pro" in n and "Max" not in n,
    "iphone-max": lambda n: n.startswith("iPhone") and "Pro Max" in n,
    "ipad": lambda n: n.startswith("iPad Pro") and "13-inch" in n,
}

family = sys.argv[1] if len(sys.argv) > 1 else "iphone"
match = MATCHERS[family]
devices = json.load(sys.stdin)["devices"]
for runtime in sorted(devices, reverse=True):
    if "iOS" not in runtime:
        continue
    for device in devices[runtime]:
        if match(device["name"]):
            print(device["udid"])
            sys.exit(0)
sys.exit(f"no available {family} simulator")
