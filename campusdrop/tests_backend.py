"""
CampusDrop - Backend Integration Test Suite
Verifies all REST API endpoints, database operations, and file streaming.
"""

import urllib.request
import urllib.parse
import json
import uuid

BASE_URL = "http://127.0.0.1:5000"

def test_endpoint(name, url, method="GET", data=None, headers=None):
    if headers is None:
        headers = {}
    
    encoded_data = None
    if data is not None:
        if isinstance(data, dict):
            encoded_data = json.dumps(data).encode("utf-8")
            headers["Content-Type"] = "application/json"
        elif isinstance(data, bytes):
            encoded_data = data

    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            status = resp.status
            body = resp.read().decode("utf-8")
            try:
                parsed_json = json.loads(body)
            except Exception:
                parsed_json = body
            print(f" [PASS] {name} ({method} {url}) -> HTTP {status}")
            return parsed_json
    except Exception as e:
        print(f" [FAIL] {name} ({method} {url}) -> Error: {e}")
        return None

def run_all_tests():
    print("\n" + "=" * 55)
    print(" Running CampusDrop Backend Integration Tests")
    print("=" * 55)

    # 1. Network Status
    net = test_endpoint("Network Status", f"{BASE_URL}/api/network/status")
    assert net and "local_ip" in net, "Network status missing local_ip"

    # 2. Network QR
    qr = test_endpoint("Network QR Code", f"{BASE_URL}/api/network/qr")
    assert qr and qr.get("success"), "Network QR generation failed"

    # 3. Device Registration
    dev_id = f"test_dev_{uuid.uuid4().hex[:6]}"
    reg = test_endpoint("Device Registration", f"{BASE_URL}/api/devices/register", method="POST", data={
        "device_id": dev_id,
        "name": "Integration Test Machine",
        "type": "laptop",
        "ip": "127.0.0.1"
    })
    assert reg and reg.get("success"), "Device registration failed"

    # 4. Device Discovery
    devs = test_endpoint("Get Discovered Devices", f"{BASE_URL}/api/devices")
    assert devs and "devices" in devs, "Discovered devices API failed"

    # 5. Multipart File Upload
    boundary = "----WebKitFormBoundary" + uuid.uuid4().hex
    body_bytes = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="test_notes.txt"\r\n'
        f"Content-Type: text/plain\r\n\r\n"
        f"CampusDrop local P2P file sharing test content 2026.\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="sender_id"\r\n\r\n'
        f"{dev_id}\r\n"
        f"--{boundary}--\r\n"
    ).encode("utf-8")

    upload_res = test_endpoint(
        "File Upload",
        f"{BASE_URL}/api/files/upload",
        method="POST",
        data=body_bytes,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}
    )
    assert upload_res and upload_res.get("success"), "File upload failed"
    file_id = upload_res["file"]["id"]

    # 6. File Download
    dl_res = test_endpoint("File Download", f"{BASE_URL}/api/files/{file_id}/download")
    assert "CampusDrop" in str(dl_res), "File download content mismatch"

    # 7. Create Transfer Request
    tx_res = test_endpoint("Create Transfer", f"{BASE_URL}/api/transfers", method="POST", data={
        "file_id": file_id,
        "sender_id": dev_id,
        "receiver_id": "test_peer_target"
    })
    assert tx_res and tx_res.get("success"), "Transfer creation failed"
    tx_id = tx_res["transfer"]["id"]

    # 8. Accept Transfer
    acc_res = test_endpoint("Accept Transfer", f"{BASE_URL}/api/transfers/{tx_id}/accept", method="POST")
    assert acc_res and acc_res.get("success"), "Accept transfer failed"

    # 9. Transfer History
    hist = test_endpoint("Transfer History", f"{BASE_URL}/api/transfers/history")
    assert hist and "history" in hist, "Transfer history failed"

    # 10. Create Room
    room_res = test_endpoint("Create Room", f"{BASE_URL}/api/rooms", method="POST", data={
        "name": "Backend Test Group",
        "creator_id": dev_id,
        "code": "TEST1",
        "dept": "Software Engineering"
    })
    assert room_res and room_res.get("success"), "Create room failed"
    room_id = room_res["room"]["id"]

    # 11. Join Room
    join_res = test_endpoint("Join Room", f"{BASE_URL}/api/rooms/join", method="POST", data={
        "code": "TEST1",
        "device_id": dev_id
    })
    assert join_res and join_res.get("success"), "Join room failed"

    # 12. Room QR Code
    room_qr = test_endpoint("Room QR Code", f"{BASE_URL}/api/rooms/{room_id}/qr")
    assert room_qr and room_qr.get("success"), "Room QR failed"

    # 13. List Rooms
    rooms_list = test_endpoint("List Rooms", f"{BASE_URL}/api/rooms")
    assert rooms_list and "rooms" in rooms_list, "List rooms failed"

    # 14. HTML Pages
    index_page = test_endpoint("Serve Index HTML", f"{BASE_URL}/index.html")
    assert index_page and "<!DOCTYPE html>" in str(index_page), "Serve index.html failed"

    print("\n" + "=" * 55)
    print(" ALL 14 BACKEND INTEGRATION TESTS PASSED SUCCESSFULLY!")
    print("=" * 55 + "\n")

if __name__ == "__main__":
    run_all_tests()
