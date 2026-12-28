import asyncio
import json
import base64
import os
import urllib.request
import websockets

SCREENSHOTS_DIR = "docs/screenshots"
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

class CDPClient:
    def __init__(self, ws_url):
        self.ws_url = ws_url
        self.ws = None
        self.msg_id = 0

    async def connect(self):
        self.ws = await websockets.connect(self.ws_url, max_size=50*1024*1024)

    async def send(self, method, params=None):
        self.msg_id += 1
        payload = {"id": self.msg_id, "method": method, "params": params or {}}
        await self.ws.send(json.dumps(payload))
        while True:
            resp = json.loads(await self.ws.recv())
            if resp.get("id") == self.msg_id:
                return resp.get("result", {})

    async def set_viewport(self, width, height, is_mobile=False, scale=1.0):
        await self.send("Emulation.setDeviceMetricsOverride", {
            "width": width,
            "height": height,
            "deviceScaleFactor": scale,
            "mobile": is_mobile,
        })
        await self.send("Emulation.setVisibleSize", {"width": width, "height": height})

    async def navigate(self, url):
        await self.send("Page.navigate", {"url": url})
        await asyncio.sleep(1.5)

    async def evaluate(self, script):
        resp = await self.send("Runtime.evaluate", {
            "expression": script,
            "returnByValue": True,
            "awaitPromise": True,
        })
        return resp.get("result", {}).get("value")

    async def screenshot(self, filename):
        path = os.path.join(SCREENSHOTS_DIR, filename)
        resp = await self.send("Page.captureScreenshot", {"format": "png"})
        data = base64.b64decode(resp["data"])
        with open(path, "wb") as f:
            f.write(data)
        print(f"Captured {path} ({len(data)} bytes)")

async def main():
    # Find page target
    req = urllib.request.urlopen("http://127.0.0.1:9222/json")
    targets = json.loads(req.read().decode("utf-8"))
    page_target = next(t for t in targets if t.get("type") == "page")
    ws_url = page_target["webSocketDebuggerUrl"]
    print("Connecting to CDP target:", ws_url)

    client = CDPClient(ws_url)
    await client.connect()
    await client.send("Page.enable")
    await client.send("DOM.enable")
    await client.send("Runtime.enable")

    # 1. Capture Homepage at 1920px, 1280px, 390px, 320px
    print("--- 1. Homepage Screenshots ---")
    await client.set_viewport(1920, 1080)
    await client.navigate("http://127.0.0.1:4173/")
    await asyncio.sleep(1)
    await client.screenshot("homepage_1920px.png")

    await client.set_viewport(1280, 800)
    await client.screenshot("homepage_1280px.png")

    await client.set_viewport(390, 844, is_mobile=True)
    await client.screenshot("homepage_390px.png")

    await client.set_viewport(320, 640, is_mobile=True)
    await client.screenshot("homepage_320px.png")

    # 2. Trigger Voice Workflow Modal/Panel on Home
    print("--- 2. Voice Workflow Screenshot ---")
    await client.set_viewport(1920, 1080)
    await client.evaluate("""(() => {
        const micBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('వాయిస్ ద్వారా చెప్పండి') || b.textContent.includes('Start Recording'));
        if (micBtn) micBtn.click();
    })()""")
    await asyncio.sleep(1)
    await client.screenshot("voice_workflow_1920px.png")

    # 3. Manual Entry View
    print("--- 3. Manual Entry Screenshots ---")
    await client.navigate("http://127.0.0.1:4173/")
    await asyncio.sleep(1)
    # Click Nav "వివరాలు నమోదు"
    await client.evaluate("""(() => {
        const navManual = Array.from(document.querySelectorAll('nav button')).find(b => b.textContent.includes('వివరాలు నమోదు') || b.textContent.includes('Manual'));
        if (navManual) navManual.click();
    })()""")
    await asyncio.sleep(1)
    await client.screenshot("manual_entry_1920px.png")

    await client.set_viewport(390, 844, is_mobile=True)
    await client.screenshot("manual_entry_390px.png")

    # 4. Fill Manual Entry with Regression Data & Go to Review
    print("--- 4. Fill Regression Data & Go to Review ---")
    await client.set_viewport(1920, 1080)
    await client.evaluate("""(() => {
        const fullFormBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('పూర్తి ఫారమ్') || b.textContent.includes('Full Form'));
        if (fullFormBtn) fullFormBtn.click();
    })()""")
    await asyncio.sleep(0.5)

    await client.evaluate("""(() => {
        function setVal(input, val) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(input, val);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const inputs = Array.from(document.querySelectorAll('input[type="number"]'));
        inputs.forEach(i => {
            if (i.placeholder && i.placeholder.includes('10')) setVal(i, '10');
            if (i.placeholder && i.placeholder.includes('20')) setVal(i, '20');
            if (i.placeholder && i.placeholder.includes('2400')) setVal(i, '2400');
            if (i.placeholder && i.placeholder.includes('200')) setVal(i, '200');
            if (i.placeholder && i.placeholder.includes('22500')) setVal(i, '22500');
        });
    })()""")
    await asyncio.sleep(0.5)

    # Click Review Details
    await client.evaluate("""(() => {
        const reviewBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('వివరాలను సమీక్షించండి') || b.textContent.includes('Review Details'));
        if (reviewBtn) reviewBtn.click();
    })()""")
    await asyncio.sleep(1)
    await client.screenshot("transaction_review_1920px.png")

    await client.set_viewport(390, 844, is_mobile=True)
    await client.screenshot("transaction_review_390px.png")

    # 5. Confirm by Farmer & Calculate
    print("--- 5. Farmer Confirmation & Payment Result ---")
    await client.set_viewport(1920, 1080)
    await client.evaluate("""(() => {
        const checkbox = document.querySelector('input[type="checkbox"]');
        if (checkbox) {
            checkbox.click();
        }
    })()""")
    await asyncio.sleep(1)

    await client.evaluate("""(() => {
        const verifyBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('లెక్కించండి') || b.textContent.includes('ఖరారు చేసి లెక్కించండి') || b.textContent.includes('Verify'));
        if (verifyBtn) verifyBtn.click();
    })()""")
    await asyncio.sleep(2)

    # Expand breakdown in result
    await client.evaluate("""(() => {
        const breakdownBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('వివరణాత్మక లెక్కల వివరాలు') || b.textContent.includes('Calculation Breakdown'));
        if (breakdownBtn) breakdownBtn.click();
    })()""")
    await asyncio.sleep(0.5)

    await client.screenshot("payment_result_1920px.png")

    await client.set_viewport(390, 844, is_mobile=True)
    await client.screenshot("payment_result_390px.png")

    # 6. Official MSP Benchmark Page
    print("--- 6. MSP Benchmark Comparison ---")
    await client.set_viewport(1920, 1080)
    await client.navigate("http://127.0.0.1:4173/")
    await asyncio.sleep(1)
    await client.evaluate("""(() => {
        const navMsp = Array.from(document.querySelectorAll('nav button')).find(b => b.textContent.includes('కనీస మద్దతు ధర') || b.textContent.includes('MSP'));
        if (navMsp) navMsp.click();
    })()""")
    await asyncio.sleep(1.5)

    # Fill Mandi Rate and Net Weight in MSP comparison
    await client.evaluate("""(() => {
        function setVal(input, val) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(input, val);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const inputs = Array.from(document.querySelectorAll('input[type="number"]'));
        inputs.forEach(i => {
            if (i.placeholder && i.placeholder.includes('2400')) setVal(i, '2400');
            if (i.placeholder && (i.placeholder.includes('9.8') || i.placeholder.includes('10'))) setVal(i, '9.80');
        });
    })()""")
    await asyncio.sleep(0.5)
    await client.screenshot("msp_comparison_1920px.png")

    await client.set_viewport(390, 844, is_mobile=True)
    await client.screenshot("msp_comparison_390px.png")

    # 7. Receipt Scan Page
    print("--- 7. Receipt Scan Page ---")
    await client.set_viewport(1920, 1080)
    await client.evaluate("""(() => {
        const navReceipt = Array.from(document.querySelectorAll('nav button')).find(b => b.textContent.includes('రశీదు ఫోటో') || b.textContent.includes('Receipt'));
        if (navReceipt) navReceipt.click();
    })()""")
    await asyncio.sleep(1)
    await client.screenshot("receipt_scan_1920px.png")

    print("All Phase 5B verification screenshots successfully captured!")

if __name__ == "__main__":
    asyncio.run(main())
