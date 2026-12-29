import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.SESA_BASE_URL || 'http://localhost:5173';
const CHROME_PATH =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('status of 401')) {
        consoleErrors.push(text);
      }
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  const uniqueEmail = `e2e.v2.${Date.now()}@sesa.local`;

  try {
    console.log('1. Checking SESA 2.0 Dark/Neon Login page...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Learn. Play. Explore. Achieve.');
    await page.waitForSelector('text=pw: sesa1234');

    console.log('2. Testing Registration flow...');
    await page.click('text=Create a free student account');
    await page.fill('input[placeholder*="Diya Sharma"]', 'E2E Explorer');
    await page.fill('input[type="date"]', '2015-05-10');
    await page.selectOption('select', 'GIRL');
    await page.fill('input[type="email"]', uniqueEmail);
    const pwInputs = page.locator('input[type="password"]');
    await pwInputs.nth(0).fill('Study1234');
    await pwInputs.nth(1).fill('Study1234');
    await page.check('input[type="checkbox"]');
    await page.click('button:has-text("Create Student Account")');

    console.log('3. Testing 7-Screen SESA 2.0 Onboarding...');
    await page.waitForSelector("text=Welcome to SESA! Let's start your learning journey.");
    await page.click('button:has-text("Let\'s Go!")');

    // Screen 2: Avatar
    await page.waitForSelector('text=Choose Your Explorer Avatar');
    await page.click('button:has-text("Continue")');

    // Screen 3: Subjects
    await page.waitForSelector('text=Select Your Learning Worlds');
    await page.click('button:has-text("Tamil")');
    await page.click('button:has-text("Continue")');

    // Screen 4: Grade
    await page.waitForSelector('text=Which grade are you in?');
    await page.click('button:has-text("5th Standard")');
    await page.click('button:has-text("Continue")');

    // Screen 5: Daily Goal
    await page.waitForSelector('text=How much time do you want to study every day?');
    await page.click('button:has-text("30 minutes per day")');
    await page.click('button:has-text("Continue")');

    // Screen 6: Interests & Learning Style
    await page.waitForSelector('text=How do you love to learn?');
    await page.click('button:has-text("See My Journey")');

    // Screen 7: Journey Summary
    await page.waitForSelector('text=Your Personalised SESA Journey is Ready!');
    await page.click('button:has-text("Start Learning!")');

    console.log('4. Verifying SESA 2.0 Home Dashboard, Fixed Shell, Copyright Footer, 7-Day Daily Rewards & Chest...');
    await page.waitForURL('**/dashboard');
    await page.waitForSelector('text=superstar!');
    await page.waitForSelector('[data-testid="app-footer"]');
    await page.waitForSelector('text=Students Educational Study App. All rights reserved.');

    // Verify header & footer stay fixed while ONLY app-scroll-body scrolls
    const scrollCheck = await page.evaluate(() => {
      const header = document.querySelector('header');
      const footer = document.querySelector('[data-testid="app-footer"]');
      const body = document.querySelector('[data-testid="app-scroll-body"]');
      if (!header || !footer || !body) return { ok: false, reason: 'missing elements' };
      const hBefore = header.getBoundingClientRect().top;
      const fBefore = footer.getBoundingClientRect().top;
      body.scrollTop = 300;
      const hAfter = header.getBoundingClientRect().top;
      const fAfter = footer.getBoundingClientRect().top;
      const winScroll = window.scrollY;
      return {
        ok: hBefore === hAfter && fBefore === fAfter && winScroll === 0,
        bodyScrollTop: body.scrollTop,
      };
    });
    assert.equal(scrollCheck.ok, true, 'Header and footer must remain fixed when body scrolls');

    await page.waitForSelector('text=7-Day Daily Rewards');
    await page.waitForSelector('text=Mathematics World');
    await page.click('button:has-text("Open")');
    await page.waitForSelector('text=Daily Treasure Chest Opened!');
    await page.waitForSelector('text=Claimed Today');

    console.log('5. Testing Safe Demo Purchase for Tamil (₹5)...');
    await page.click('a:has-text("Subjects & Shop")');
    await page.waitForURL('**/subjects');
    await page.click('button:has-text("Unlock for ₹5")');
    await page.waitForSelector('text=Demo Purchase – No real payment processed');
    await page.click('button:has-text("Confirm Demo Unlock (₹5)")');
    await page.waitForSelector('text=Demo Purchase – No real payment processed. Tamil unlocked!');

    console.log('6. Testing Adventure Worlds Map & Interactive Lesson...');
    await page.click('a:has-text("Adventure Worlds")');
    await page.waitForURL('**/learn**');
    await page.click('button:has-text("Mathematics World")');
    await page.waitForSelector('text=Multiplication Mountain');
    await page.click('button:has-text("Mental Multiplication Power")');
    await page.waitForURL('**/lessons/**');
    await page.waitForSelector('text=Split and Conquer');
    await page.click('button:has-text("Next Card")');
    await page.click('button:has-text("Start Quiz")');

    console.log('7. Testing Interactive Quiz Engine (24x9 explanation + 5-streak diamonds)...');
    await page.waitForURL('**/quizzes/**');
    await page.waitForSelector('text=What is 24 × 9?');
    await page.click('button:has-text("236")');
    await page.click('button:has-text("Check Answer")');
    await page.waitForSelector('text=Not quite! The correct answer is 216.');
    await page.waitForSelector('text=180 + 36 = 216');
    await page.click('button:has-text("Next Question")');

    await page.waitForSelector('text=What is 35 × 6?');
    await page.fill('input[type="number"]', '210');
    await page.click('button:has-text("Check Answer")');
    await page.click('button:has-text("Next Question")');

    await page.waitForSelector('text=18 × 5 equals 90.');
    await page.click('button:has-text("True")');
    await page.click('button:has-text("Check Answer")');
    await page.click('button:has-text("Next Question")');

    await page.waitForSelector('text=Half of 150 is');
    await page.fill('input[type="text"]', '75');
    await page.click('button:has-text("Check Answer")');
    await page.click('button:has-text("Next Question")');

    await page.waitForSelector('text=Match each fraction');
    const selects = page.locator('select');
    await selects.nth(0).selectOption('50%');
    await selects.nth(1).selectOption('25%');
    await selects.nth(2).selectOption('75%');
    await page.click('button:has-text("Check Answer")');
    await page.click('button:has-text("Next Question")');

    await page.waitForSelector('text=shape with 4 equal sides');
    await page.fill('input[type="text"]', 'square');
    await page.click('button:has-text("Check Answer")');
    await page.waitForSelector('text=+10 Diamonds!');
    await page.click('button:has-text("See Quiz Results")');
    await page.waitForSelector('[data-testid="level-complete-popup"]');
    await page.waitForSelector('[data-testid="flying-balloons-layer"]');
    await page.waitForSelector('text=Congratulations! Level Complete!');
    await page.click('button:has-text("Awesome! Continue")');
    await page.waitForSelector('text=5/6');
    await page.waitForSelector('text=83%');

    console.log('8. Testing Dynamic Quiz Generation, Vibe Music, SESA Buddy, and 1000+ Avatar Studio...');
    // Verify Vibe Background Music HUD toggle & switcher work without errors
    await page.waitForSelector('[data-testid="vibe-music-toggle"]');
    await page.click('button[aria-label="Switch Music Vibe"]');
    await page.click('[data-testid="vibe-music-toggle"]');
    await page.click('[data-testid="vibe-music-toggle"]');

    await page.click('button:has-text("Play Fresh Dynamic Set")');
    await page.waitForSelector('text=Dynamic');
    await page.click('button:has-text("Exit")');
    await page.click('button:has-text("Exit Quiz")');
    await page.waitForURL('**/lessons/**');

    await page.waitForSelector('[data-testid="floating-sesa-chatbot"]');
    await page.click('[data-testid="floating-sesa-chatbot"]');
    await page.waitForSelector('[data-testid="sesa-chatbot-dock"]');
    await page.click('button:has-text("Hi!")');
    await page.waitForSelector("text=What's on your mind today?");
    await page.waitForSelector("text=I don't understand division.");
    await page.click('button:has-text("I don\'t understand division.")');
    await page.waitForSelector('text=12 chocolates');
    await page.click('button[aria-label="Close Assistant"]');

    // Roblox-style 1000+ Avatar Studio & Diamond Shop
    await page.click('aside a:has-text("Avatar Studio")');
    await page.waitForURL('**/avatar');
    await page.waitForSelector('text=Avatar Studio & Shop');
    await page.waitForSelector('text=Avatars & Gear');
    await page.fill('input[placeholder*="Search 1,000+ avatars"]', 'Dragon');
    await page.waitForSelector('h3:has-text("Dragon")');
    await page.fill('input[placeholder*="Search 1,000+ avatars"]', '');

    await page.click('button:has-text("Hats")');
    await page.waitForSelector('text=Neon Cap');
    const capCard = page.locator('[data-testid="avatar-item-hat_cap"]');
    await capCard.locator('button:has-text("Equip Free Item")').click();
    await page.waitForSelector('text=Equipped Neon Cap!');

    await page.click('button:has-text("Glasses")');
    const shadesCard = page.locator('[data-testid="avatar-item-glasses_shades"]');
    await shadesCard.locator('button:has-text("Buy for 6 💎")').click();
    await page.waitForSelector('text=Unlocked & equipped Cool Shades');

    console.log('9. Verifying Mobile Responsive Viewport (390x844) & 5-tab Bottom Nav...');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('nav a:has-text("Challenges") >> visible=true').click();
    await page.waitForURL('**/challenges');
    await page.waitForSelector('text=Daily Challenges');
    await page.waitForSelector('text=Multiplayer Skill Battles');

    await page.locator('nav a:has-text("Ranks") >> visible=true').click();
    await page.waitForURL('**/leaderboard');
    await page.waitForSelector('text=SESA Leaderboard');

    await page.click('a[aria-label="Open Avatar Studio"]');
    await page.waitForURL('**/avatar');
    await page.waitForSelector('text=Avatar Studio & Shop');

    const hasMobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    assert.equal(hasMobileOverflow, false, 'Mobile layout should not horizontally overflow');

    console.log('10. Testing Admin, Teacher & Parent dashboards...');
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.click('aside button:has-text("Sign Out")');
    await page.waitForURL('**/login');
    await page.click('button:has-text("Admin: admin")');
    await page.click('button:has-text("Sign In & Start Learning")');
    await page.waitForURL('**/admin');
    await page.waitForSelector('text=SESA Admin Dashboard');

    await page.click('aside button:has-text("Sign Out")');
    await page.waitForURL('**/login');
    await page.click('button:has-text("Teacher: teacher")');
    await page.click('button:has-text("Sign In & Start Learning")');
    await page.waitForURL('**/teacher');
    await page.waitForSelector('text=Teacher Hub');

    await page.click('aside button:has-text("Sign Out")');
    await page.waitForURL('**/login');
    await page.click('button:has-text("Parent: parent")');
    await page.click('button:has-text("Sign In & Start Learning")');
    await page.waitForURL('**/parent');
    await page.waitForSelector('text=Parent Portal');
    await page.waitForSelector('text=Study Reminder:');

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);

    console.log('✅ All SESA 2.0 Browser E2E checks passed across desktop & mobile!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('❌ Browser E2E test failed:', err);
  process.exit(1);
});
