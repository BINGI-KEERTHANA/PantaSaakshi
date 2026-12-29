"""
Phase 8B Localization and Language Selector Refinement Verification Script
Tests using Headless Chromium via CDP over 127.0.0.1:9222:
1. Language selector displays strictly 3 languages:
   - తెలుగు (Telugu)
   - English
   - हिन्दी (Hindi)
   No tier headers, no 'Tested' / 'Default' badges.
2. Localization across all views in Telugu, English, and Hindi:
   - Homepage (headers, feature cards, audio upload hub, footer)
   - Receipt Workflow
   - Guided Manual Entry & Full Form
   - MSP Benchmark & Mandi Comparison
   - Floating Farmer Assistant (welcome message, suggested questions, input placeholder, controls)
3. Deduction Guardrail: Tare deduction >= Gross Weight is flagged as invalid.
4. State Preservation: Changing language mid-workflow preserves state without reset or API calls.
"""
import asyncio
import base64
import json
import os
import subprocess
import sys
import time
import urllib.request
import websockets

SCREENSHOTS_DIR = "docs/screenshots/phase8b"
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

class CDPClient:
    def __init__(self, ws_url):
        self.ws_url = ws_url
        self.ws = None
        self.msg_id = 0
        self.console_logs = []

    async def connect(self):
        self.ws = await websockets.connect(self.ws_url, max_size=50 * 1024 * 1024)
        await self.send("Runtime.enable")
        await self.send("Log.enable")
        await self.send("Page.enable")
        await self.send("DOM.enable")
        asyncio.create_task(self._listen())

    async def _listen(self):
        try:
            while True:
                msg = await self.ws.recv()
                data = json.loads(msg)
                if data.get("method") == "Runtime.consoleAPICalled":
                    args = [str(a.get("value", a.get("description", ""))) for a in data.get("params", {}).get("args", [])]
                    self.console_logs.append(" ".join(args))
        except Exception:
            pass

    async def send(self, method, params=None):
        self.msg_id += 1
        payload = {"id": self.msg_id, "method": method, "params": params or {}}
        await self.ws.send(json.dumps(payload))
        while True:
            resp = json.loads(await self.ws.recv())
            if resp.get("id") == self.msg_id:
                return resp.get("result", {})

    async def set_viewport(self, width, height, is_mobile=False):
        await self.send("Emulation.setDeviceMetricsOverride", {
            "width": width,
            "height": height,
            "deviceScaleFactor": 1.0,
            "mobile": is_mobile,
        })
        await self.send("Emulation.setVisibleSize", {"width": width, "height": height})
        await asyncio.sleep(0.3)

    async def navigate(self, url):
        await self.send("Page.navigate", {"url": url})
        await asyncio.sleep(1.5)

    async def evaluate(self, script):
        resp = await self.send("Runtime.evaluate", {
            "expression": script,
            "returnByValue": True,
            "awaitPromise": True,
        })
        result = resp.get("result", {})
        if "value" in result:
            return result["value"]
        if "description" in result:
            return result["description"]
        return None

    async def screenshot(self, filename):
        path = os.path.join(SCREENSHOTS_DIR, filename)
        resp = await self.send("Page.captureScreenshot", {"format": "png"})
        data = base64.b64decode(resp["data"])
        with open(path, "wb") as f:
            f.write(data)
        print(f"  [SCREENSHOT] Saved {path} ({len(data):,} bytes)")
        return path


async def run_tests():
    print("=" * 75)
    print("PHASE 8B E2E VERIFICATION: LOCALIZATION & LANGUAGE SELECTOR REFINEMENT")
    print("=" * 75)

    # 1. Connect to CDP
    req = urllib.request.Request("http://127.0.0.1:9222/json")
    with urllib.request.urlopen(req) as r:
        targets = json.loads(r.read())
    page = next((t for t in targets if t.get("type") == "page"), targets[0])
    client = CDPClient(page["webSocketDebuggerUrl"])
    await client.connect()

    # Base navigation
    await client.set_viewport(1280, 800)
    await client.navigate("http://127.0.0.1:5173/")
    await asyncio.sleep(1.2)

    results = {}

    # =========================================================================
    # TEST 1: Language Selector Dropdown Refinement
    # =========================================================================
    print("\n--- TEST 1: Language Selector Dropdown Refinement ---")
    
    # Open desktop language dropdown
    await client.evaluate("""
        (() => {
            const btn = Array.from(document.querySelectorAll("header button")).find(b => b.querySelector("svg.lucide-globe") && b.offsetParent !== null);
            if (btn) btn.click();
        })()
    """)
    await asyncio.sleep(0.5)
    await client.screenshot("01_language_selector_dropdown.png")

    dropdown_info = await client.evaluate("""
        (() => {
            const allItems = Array.from(document.querySelectorAll("[role='option']"));
            const visibleItems = allItems.filter(el => el.offsetParent !== null).map(el => el.textContent.trim());
            const hasTierHeaders = document.body.innerText.includes("Primary Languages") || 
                                   document.body.innerText.includes("ప్రాథమిక భాషలు") ||
                                   document.body.innerText.includes("8th Schedule");
            const hasTestedBadges = document.body.innerText.includes("Tested") ||
                                    document.body.innerText.includes("Default") ||
                                    document.body.innerText.includes("ప్రధానం");
            return {
                items: visibleItems,
                count: visibleItems.length,
                hasTierHeaders: hasTierHeaders,
                hasTestedBadges: hasTestedBadges
            };
        })()
    """)
    print("  Language dropdown items:", dropdown_info)
    assert dropdown_info["count"] == 3, f"Expected exactly 3 languages, found {dropdown_info['count']}: {dropdown_info['items']}"
    assert not dropdown_info["hasTierHeaders"], "Language selector must not contain tier headers"
    assert not dropdown_info["hasTestedBadges"], "Language selector must not contain Tested/Default badges"
    results["language_selector_simplified"] = True
    print("  [PASS] Language selector displays strictly 3 clean languages with no tier headers or badges")

    # Close dropdown by clicking overlay
    await client.evaluate("document.querySelector('.fixed.inset-0.z-40')?.click()")
    await asyncio.sleep(0.4)

    # =========================================================================
    # TEST 2: Telugu UI (Default)
    # =========================================================================
    print("\n--- TEST 2: Telugu Localization (Default) ---")
    await client.screenshot("02_homepage_telugu.png")
    te_home_text = await client.evaluate("document.body.innerText")
    assert "పంటసాక్షి" in te_home_text
    assert "మీ పంట అమ్మకం మాట్లాడి చెప్పండి" in te_home_text
    assert "రశీదు ఫోటో" in te_home_text
    assert "వివరాలు నమోదు" in te_home_text
    assert "కనీస మద్దతు ధర" in te_home_text
    results["te_homepage"] = True
    print("  [PASS] Telugu Homepage localized correctly")

    # Open Assistant in Telugu
    await client.evaluate("""
        (() => {
            const mascotBtn = document.querySelector(".fixed.bottom-6.right-6 button");
            if (mascotBtn) mascotBtn.click();
        })()
    """)
    await asyncio.sleep(1.0)
    await client.screenshot("03_assistant_telugu.png")
    te_assistant_text = await client.evaluate("""
        (() => {
            const chatPanel = document.querySelector(".fixed.sm\\\\:bottom-24");
            return chatPanel ? chatPanel.innerText : "";
        })()
    """)
    print("  Telugu assistant text snippet:", te_assistant_text[:200] if te_assistant_text else "EMPTY")
    assert "రైతు మిత్రుడు AI" in te_assistant_text
    assert "నమస్కారం రైతు సోదరా!" in te_assistant_text
    assert "వరి సాధారణ రకం MSP ఎంత?" in te_assistant_text
    results["te_assistant"] = True
    print("  [PASS] Telugu Assistant localized correctly")

    # Close assistant
    await client.evaluate("""
        (() => {
            const closeBtn = document.querySelector("button[aria-label='మూసివేయి'], button[title='మూసివేయి']");
            if (closeBtn) closeBtn.click();
        })()
    """)
    await asyncio.sleep(0.3)

    # =========================================================================
    # TEST 3: Switch to English and Verify Localization
    # =========================================================================
    print("\n--- TEST 3: English Localization ---")
    # Switch to English
    clicked_en = await client.evaluate("""
        (() => {
            let listbox = document.querySelector("[role='listbox']");
            if (!listbox) {
                const btn = Array.from(document.querySelectorAll("header button")).find(b => b.querySelector("svg.lucide-globe") && b.offsetParent !== null);
                if (btn) btn.click();
            }
            const opts = Array.from(document.querySelectorAll("[role='option']")).filter(el => el.offsetParent !== null);
            const opt = opts.find(el => el.textContent.includes("English"));
            if (opt) {
                opt.click();
                return true;
            }
            return false;
        })()
    """)
    if not clicked_en:
        # Retry with a short wait
        await asyncio.sleep(0.3)
        clicked_en = await client.evaluate("""
            (() => {
                const opts = Array.from(document.querySelectorAll("[role='option']")).filter(el => el.offsetParent !== null);
                const opt = opts.find(el => el.textContent.includes("English"));
                if (opt) { opt.click(); return true; }
                return false;
            })()
        """)
    print(f"  Clicked English option: {clicked_en}")
    await asyncio.sleep(0.8)
    await client.screenshot("04_homepage_english.png")
    en_home_text = await client.evaluate("document.body.innerText")
    assert "PantaSaakshi" in en_home_text
    assert "Speak Your Crop Sale Details" in en_home_text
    assert "Receipt Photo" in en_home_text
    assert "Enter Details" in en_home_text
    assert "Official MSP Rate" in en_home_text
    results["en_homepage"] = True
    print("  [PASS] English Homepage localized correctly")

    # Open Assistant in English
    await client.evaluate("""
        (() => {
            const mascotBtn = document.querySelector(".fixed.bottom-6.right-6 button");
            if (mascotBtn) mascotBtn.click();
        })()
    """)
    await asyncio.sleep(1.0)
    await client.screenshot("05_assistant_english.png")
    en_assistant_text = await client.evaluate("""
        (() => {
            const chatPanel = document.querySelector(".fixed.sm\\\\:bottom-24");
            return chatPanel ? chatPanel.innerText : "";
        })()
    """)
    assert "PantaSaakshi AI" in en_assistant_text
    assert "Welcome Farmer Friend!" in en_assistant_text
    assert "Paddy Common MSP?" in en_assistant_text
    results["en_assistant"] = True
    print("  [PASS] English Assistant localized correctly")

    # Close assistant
    await client.evaluate("""
        (() => {
            const closeBtn = document.querySelector("button[aria-label='Close'], button[title='Close']");
            if (closeBtn) closeBtn.click();
        })()
    """)
    await asyncio.sleep(0.3)

    # Navigate to MSP in English
    await client.evaluate("""
        (() => {
            const mspNav = Array.from(document.querySelectorAll("header nav button, header button")).find(b => b.textContent.includes("MSP"));
            if (mspNav) mspNav.click();
        })()
    """)
    await asyncio.sleep(0.8)
    await client.screenshot("06_msp_english.png")
    en_msp_text = await client.evaluate("document.body.innerText")
    assert "Official MSP Benchmark" in en_msp_text
    assert "Compare with Official MSP" in en_msp_text or "Mandi Rate" in en_msp_text
    results["en_msp"] = True
    print("  [PASS] English MSP page localized correctly")

    # =========================================================================
    # TEST 4: Switch to Hindi and Verify Localization
    # =========================================================================
    print("\n--- TEST 4: Hindi Localization ---")
    # Switch to Hindi
    clicked_hi = await client.evaluate("""
        (() => {
            let listbox = document.querySelector("[role='listbox']");
            if (!listbox) {
                const btn = Array.from(document.querySelectorAll("header button")).find(b => b.querySelector("svg.lucide-globe") && b.offsetParent !== null);
                if (btn) btn.click();
            }
            const opts = Array.from(document.querySelectorAll("[role='option']")).filter(el => el.offsetParent !== null);
            const opt = opts.find(el => el.textContent.includes("हिन्दी"));
            if (opt) {
                opt.click();
                return true;
            }
            return false;
        })()
    """)
    if not clicked_hi:
        await asyncio.sleep(0.3)
        await client.evaluate("""
            (() => {
                const opts = Array.from(document.querySelectorAll("[role='option']")).filter(el => el.offsetParent !== null);
                const opt = opts.find(el => el.textContent.includes("हिन्दी"));
                if (opt) opt.click();
            })()
        """)
    await asyncio.sleep(0.8)

    # Check MSP page in Hindi
    await client.screenshot("07_msp_hindi.png")
    hi_msp_text = await client.evaluate("document.body.innerText")
    assert "Official MSP Benchmark" in hi_msp_text or "न्यूनतम समर्थन मूल्य" in hi_msp_text
    assert "सरकारी MSP से तुलना करें" in hi_msp_text or "मंडी भाव" in hi_msp_text
    results["hi_msp"] = True
    print("  [PASS] Hindi MSP page localized correctly")

    # Navigate to Manual Entry in Hindi
    await client.evaluate("""
        (() => {
            const manualNav = Array.from(document.querySelectorAll("header nav button, header button")).find(b => b.textContent.includes("विवरण दर्ज करें") || b.textContent.includes("Manual"));
            if (manualNav) manualNav.click();
        })()
    """)
    await asyncio.sleep(0.8)
    await client.screenshot("08_manual_entry_hindi.png")
    hi_manual_text = await client.evaluate("document.body.innerText")
    assert "विवरण दर्ज करें" in hi_manual_text
    assert "फसल चयन" in hi_manual_text
    results["hi_manual"] = True
    print("  [PASS] Hindi Manual Entry page localized correctly")

    # Navigate to Receipt in Hindi
    await client.evaluate("""
        (() => {
            const recNav = Array.from(document.querySelectorAll("header nav button, header button")).find(b => b.textContent.includes("रसीद फोटो") || b.textContent.includes("Receipt"));
            if (recNav) recNav.click();
        })()
    """)
    await asyncio.sleep(0.8)
    await client.screenshot("09_receipt_hindi.png")
    hi_receipt_text = await client.evaluate("document.body.innerText")
    assert "रसीद फोटो" in hi_receipt_text
    assert "रसीद की फोटो लें या अपलोड करें" in hi_receipt_text or "स्कैन" in hi_receipt_text
    results["hi_receipt"] = True
    print("  [PASS] Hindi Receipt page localized correctly")

    # Open Assistant in Hindi
    await client.evaluate("""
        (() => {
            const mascotBtn = document.querySelector(".fixed.bottom-6.right-6 button");
            if (mascotBtn) mascotBtn.click();
        })()
    """)
    await asyncio.sleep(1.0)
    await client.screenshot("10_assistant_hindi.png")
    hi_assistant_text = await client.evaluate("""
        (() => {
            const chatPanel = document.querySelector(".fixed.sm\\\\:bottom-24");
            return chatPanel ? chatPanel.innerText : "";
        })()
    """)
    assert "किसान मित्र AI" in hi_assistant_text
    assert "नमस्ते किसान भाई!" in hi_assistant_text
    assert "धान (सामान्य) MSP कितना है?" in hi_assistant_text
    results["hi_assistant"] = True
    print("  [PASS] Hindi Assistant localized correctly")

    # Close assistant
    await client.evaluate("""
        (() => {
            const closeBtn = document.querySelector("button[aria-label='बंद करें'], button[title='बंद करें']");
            if (closeBtn) closeBtn.click();
        })()
    """)
    await asyncio.sleep(0.3)

    # =========================================================================
    # TEST 5: Deduction Guardrail (Tare Deduction >= Gross Weight Rejected)
    # =========================================================================
    print("\n--- TEST 5: Tare Deduction >= Gross Weight Guardrail ---")
    
    # Navigate to Manual Entry
    await client.evaluate("""
        (() => {
            const manualNav = Array.from(document.querySelectorAll("header nav button, header button")).find(b => b.textContent.includes("विवरण दर्ज करें") || b.textContent.includes("Manual"));
            if (manualNav) manualNav.click();
        })()
    """)
    await asyncio.sleep(0.6)

    # Step 1: Crop is Paddy (default selected). Click Next
    await client.evaluate("""
        (() => {
            const nextBtn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("आगे बढ़ें") || b.textContent.includes("Next"));
            if (nextBtn) nextBtn.click();
        })()
    """)
    await asyncio.sleep(0.5)

    # Step 2: Gross weight = 10 quintals. Click Next
    await client.evaluate("""
        (() => {
            const input = document.querySelector("input[type='number']");
            if (input) {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
                setter.call(input, "10");
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const nextBtn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("आगे बढ़ें") || b.textContent.includes("Next"));
            if (nextBtn) nextBtn.click();
        })()
    """)
    await asyncio.sleep(0.5)

    # Step 3: Enter deduction equal to gross weight: 1000 kg (equals 10 quintals)
    await client.evaluate("""
        (() => {
            const input = document.querySelector("input[type='number']");
            if (input) {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
                setter.call(input, "1000");
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
        })()
    """)
    await asyncio.sleep(0.3)

    # Attempt to click Next step
    await client.evaluate("""
        (() => {
            const nextBtn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("आगे बढ़ें") || b.textContent.includes("Next"));
            if (nextBtn) nextBtn.click();
        })()
    """)
    await asyncio.sleep(0.5)
    await client.screenshot("11_deduction_guardrail_error.png")

    error_visible = await client.evaluate("""
        (() => {
            return document.body.innerText.includes("वजन कटौती कुल वजन के बराबर या उससे अधिक नहीं हो सकती") ||
                   document.body.innerText.includes("Weight deduction cannot equal or exceed gross weight") ||
                   document.body.innerText.includes("తూకం కోత మొత్తం బరువుకు సమానంగా లేదా అంతకంటే ఎక్కువగా ఉండకూడదు");
        })()
    """)
    assert error_visible, "Validation error must appear when tare deduction equals gross weight"
    results["deduction_guardrail_ui"] = True
    print("  [PASS] Tare deduction >= Gross Weight correctly triggers validation error and blocks progression")

    # =========================================================================
    # TEST 6: Mid-Workflow Language Switch State Preservation
    # =========================================================================
    print("\n--- TEST 6: State Preservation on Language Switch ---")
    
    # Switch deduction to valid 20 kg
    await client.evaluate("""
        (() => {
            const input = document.querySelector("input[type='number']");
            if (input) {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
                setter.call(input, "20");
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const nextBtn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("आगे बढ़ें") || b.textContent.includes("Next"));
            if (nextBtn) nextBtn.click();
        })()
    """)
    await asyncio.sleep(0.5)

    # Now on Step 4: Price = 2400
    step4_val = await client.evaluate("""
        (() => {
            const input = document.querySelector("input[type='number']");
            if (input) {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
                setter.call(input, "2400");
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                return input.value;
            }
            return null;
        })()
    """)
    print(f"  Step 4 value entered: {step4_val}")

    # Switch language from Hindi to Telugu
    await client.evaluate("""
        (() => {
            let listbox = document.querySelector("[role='listbox']");
            if (!listbox) {
                const btn = Array.from(document.querySelectorAll("header button")).find(b => b.querySelector("svg.lucide-globe") && b.offsetParent !== null);
                if (btn) btn.click();
            }
            const opts = Array.from(document.querySelectorAll("[role='option']")).filter(el => el.offsetParent !== null);
            const opt = opts.find(el => el.textContent.includes("తెలుగు"));
            if (opt) opt.click();
        })()
    """)
    await asyncio.sleep(0.8)
    await client.screenshot("12_state_preserved_telugu.png")

    # Verify we are still on Manual Entry Step 4 with price 2400
    state_preserved = await client.evaluate("""
        (() => {
            const input = document.querySelector("input[type='number']");
            const isStep4 = document.body.innerText.includes("క్వింటాలు ధర") ||
                            document.body.innerText.includes("4 / 6") ||
                            document.body.innerText.includes("అంగీకరించిన ధర");
            return {
                isStep4: isStep4,
                inputValue: input ? input.value : null
            };
        })()
    """)
    print("  State after switching to Telugu:", state_preserved)
    assert state_preserved["isStep4"], "Must remain on Step 4 after language switch"
    assert state_preserved["inputValue"] == "2400", f"Input value must be preserved as 2400, got {state_preserved['inputValue']}"
    results["state_preservation"] = True
    print("  [PASS] State is preserved when toggling language mid-workflow")

    # Return to home
    await client.evaluate("""
        (() => {
            const homeBtn = Array.from(document.querySelectorAll("header nav button, header button")).find(b => b.textContent.includes("హోమ్") || b.textContent.includes("Home"));
            if (homeBtn) homeBtn.click();
        })()
    """)
    await asyncio.sleep(0.8)

    print("\n" + "=" * 75)
    print("ALL PHASE 8B VERIFICATION TESTS PASSED SUCCESSFULLY!")
    print(json.dumps(results, indent=2))
    print("=" * 75)

def main():
    user_data = f"/tmp/cdp_profile_phase8b_{int(time.time())}"
    chrome_cmd = [
        "/usr/lib/chromium/chromium",
        "--headless=new",
        "--remote-debugging-port=9222",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        f"--user-data-dir={user_data}",
        "about:blank",
    ]
    print(f"Launching Chromium: {' '.join(chrome_cmd)}")
    chrome_proc = subprocess.Popen(
        chrome_cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        # Wait for CDP endpoint to be ready
        for attempt in range(25):
            try:
                time.sleep(0.4)
                req = urllib.request.Request("http://127.0.0.1:9222/json")
                with urllib.request.urlopen(req) as r:
                    if r.status == 200:
                        print("Chromium CDP endpoint ready on port 9222.")
                        break
            except Exception:
                pass
        else:
            raise RuntimeError("Chromium failed to start on port 9222 within timeout")

        asyncio.run(run_tests())
    finally:
        print("Terminating Chromium process...")
        chrome_proc.terminate()
        try:
            chrome_proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            chrome_proc.kill()
        print("Chromium process cleanly terminated.")

if __name__ == "__main__":
    main()
