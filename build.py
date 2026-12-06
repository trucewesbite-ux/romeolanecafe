#!/usr/bin/env python3
"""Generates the four static pages of the Romeo Lane site into the repo root."""
import pathlib
OUT = pathlib.Path('/home/user/romeolanecafe')

SPRITE = '''<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
<symbol id="i-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></symbol>
<symbol id="i-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></symbol>
<symbol id="i-phone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h3.5l1.6 4-2 1.3a11 11 0 0 0 5.6 5.6l1.3-2 4 1.6V18a2 2 0 0 1-2 2A14 14 0 0 1 3 6a2 2 0 0 1 2-2Z"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="m3.5 7 8.5 6.5L20.5 7"/></symbol>
<symbol id="i-insta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6" fill="currentColor"/></symbol>
<symbol id="i-plus" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8 2v12M2 8h12"/></symbol>
<symbol id="i-minus" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 8h12"/></symbol>
<symbol id="i-plate" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="26" r="14"/><circle cx="24" cy="26" r="8.5"/><path d="M6 8v10a3 3 0 0 0 3 3v19M9 8v8M42 8c-3 2-4 6-4 11 0 3 1 4 4 4v17"/></symbol>
<symbol id="i-cup" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 16h26v10a13 13 0 0 1-26 0V16Z"/><path d="M35 19h3a4 4 0 0 1 0 9h-3.5M17 6c-2 2 2 4 0 6M24 5c-2 2 2 4 0 7M31 6c-2 2 2 4 0 6M12 44h22"/></symbol>
<symbol id="i-note" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 35V11l20-4v24"/><circle cx="12.5" cy="35.5" r="5.5"/><circle cx="32.5" cy="31.5" r="5.5"/><path d="M18 18l20-4"/></symbol>
<symbol id="i-mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 29V15a11 11 0 0 1 22 0v14"/><path d="M16 29V15M11.2 29l3-14M20.8 29l-3-14M3 29h26"/></symbol>
</svg>'''


def icon(n, cls=''):
    c = f' class="{cls}"' if cls else ''
    return f'<svg{c} aria-hidden="true" focusable="false"><use href="#i-{n}"/></svg>'


def head(title, desc, page):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#40110D">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/BodoniModa-normal-400.ttf" as="font" type="font/ttf" crossorigin>
<link rel="preload" href="assets/fonts/InstrumentSans-normal-400.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="css/style.css">
<script src="js/scene.js" defer></script>
<script src="js/main.js" defer></script>
</head>
'''


def nav(page):
    def a(href, label, key):
        cur = ' aria-current="page"' if key == page else ''
        return f'<a class="nav__link" href="{href}"{cur}>{label}</a>'
    return f'''<header class="nav">
  <div class="nav__in">
    <a class="brand" href="index.html" aria-label="Romeo Lane Patna, home">{icon('mark')}<span translate="no">Romeo Lane</span></a>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-controls="site-links" aria-label="Open menu"><span></span><span></span></button>
    <nav id="site-links" class="nav__links" aria-label="Main">
      {a('index.html', 'Home', 'home')}
      {a('about.html', 'About', 'about')}
      {a('contact.html', 'Contact', 'contact')}
      <a class="btn btn--sm nav__cta" href="reserve.html"{' aria-current="page"' if page == 'reserve' else ''}><span>Reserve a Table</span></a>
    </nav>
  </div>
</header>'''


def footer():
    return f'''<footer class="footer" data-lane="Goodnight">
  <div class="wrap">
    <div class="footer__card glass">
    <div class="footer__grid">
      <div class="footer__brand">
        <a class="brand" href="index.html" aria-label="Romeo Lane Patna, home">{icon('mark')}<span translate="no">Romeo Lane</span></a>
        <p>Elevated dining, handcrafted mocktails and high-energy nightlife on Boring Road, Patna.</p>
      </div>
      <div>
        <h2>Visit</h2>
        <address>1st &amp; 2nd Floor, B-9, SK Puri,<br>Boring Road, Sri Krishnapuri,<br>Patna, Bihar 800001</address>
        <p style="margin-top:.7rem">Monday to Sunday<br>12:30&nbsp;PM – 11:45&nbsp;PM</p>
      </div>
      <div>
        <h2>Reach us</h2>
        <ul>
          <li><a href="tel:+919199966935">+91 91999 66935</a></li>
          <li><a href="tel:+919199966936">+91 91999 66936</a></li>
          <li><a href="mailto:romeolane.patna@gmail.com">romeolane.patna@gmail.com</a></li>
          <li><a href="https://www.instagram.com/romeolanepatna/" rel="noopener" target="_blank">@romeolanepatna</a></li>
        </ul>
      </div>
      <div>
        <h2>Pages</h2>
        <ul>
          <li><a href="index.html">Home</a></li>
          <li><a href="index.html#menu">Menu</a></li>
          <li><a href="about.html">About</a></li>
          <li><a href="contact.html">Contact</a></li>
          <li><a href="reserve.html">Reserve a table</a></li>
        </ul>
      </div>
    </div>
    </div>
    <div class="footer__word" aria-hidden="true" translate="no">Romeo Lane</div>
    <div class="footer__base">
      <span>&copy; <span data-year>2026</span> Romeo Lane Patna</span>
      <span>Concept website. Forms are a demo and send nothing.</span>
    </div>
  </div>
</footer>'''



COUPLE = '''<div class="couple" aria-hidden="true"><div class="couple__flip">
<svg viewBox="0 0 88 118" fill="none">
  <ellipse cx="44" cy="112" rx="30" ry="3.5" fill="#000" opacity=".28"/>
  <g class="leg" data-leg="0"><rect x="19" y="68" width="7" height="38" rx="3.5" fill="#2A0A08"/><ellipse cx="22.5" cy="107" rx="6" ry="3" fill="#D9C1BF"/></g>
  <g class="leg" data-leg="1"><rect x="28" y="68" width="7" height="38" rx="3.5" fill="#2A0A08"/><ellipse cx="31.5" cy="107" rx="6" ry="3" fill="#D9C1BF"/></g>
  <g class="leg" data-leg="1"><rect x="55" y="82" width="5" height="25" rx="2.5" fill="#D9C1BF"/><ellipse cx="57.5" cy="108" rx="5" ry="2.6" fill="#8C5D5D"/></g>
  <g class="leg" data-leg="0"><rect x="63" y="82" width="5" height="25" rx="2.5" fill="#D9C1BF"/><ellipse cx="65.5" cy="108" rx="5" ry="2.6" fill="#8C5D5D"/></g>
  <g class="body" data-body>
    <path d="M16 30q10-5 20 0l-1 40H17Z" fill="#BF8F8F"/><path d="M26 30v40" stroke="#591F12" stroke-opacity=".5"/>
    <path d="M52 31q10-4 20 0l7 54H45Z" fill="#E3A9A0"/><path d="M52 31q10 5 20 0" stroke="#8C5D5D" stroke-width="1.4"/>
    <path d="M36 33 44 62M52 34 44 62" stroke="#D9C1BF" stroke-width="5" stroke-linecap="round"/>
    <path d="M18 34 15 62M71 34l4 24" stroke="#D9C1BF" stroke-width="5" stroke-linecap="round"/>
    <circle cx="44" cy="63" r="4.2" fill="#F0D4CF"/>
    <circle cx="75.5" cy="60" r="3.4" fill="#C65b54"/><circle cx="75.5" cy="60" r="1.4" fill="#7f2a29"/>
    <circle cx="26" cy="17" r="9" fill="#D9C1BF"/><path d="M17 16c0-9 6-11 10-10 5 0 9 4 8 11-3-5-9-6-18-1Z" fill="#2A0A08"/>
    <circle cx="62" cy="19" r="8.5" fill="#D9C1BF"/><path d="M53 20c-3-11 6-16 13-12 5 3 6 9 5 17 2 6 1 10-2 12 2-6 0-9-3-11-5 0-10-1-13-6Z" fill="#40110D"/>
  </g>
</svg></div></div>'''


def body_open(page, scene):
    return f'''<body data-page="{page}">
{SPRITE}
<a class="skip" href="#main">Skip to content</a>
{nav(page)}
<div class="aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<div class="wall" aria-hidden="true"></div>
<canvas id="scene" aria-hidden="true" {scene}></canvas>
<div class="candle-cursor" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
{COUPLE}
'''


HOME_SCENE = 'data-x=".75" data-mx=".64" data-table=".7" data-base=".84" data-mtable=".8" data-mbase=".955"'
INNER_SCENE = 'data-x=".8" data-mx=".7" data-table=".6" data-base=".72" data-scale=".86" data-mtable=".64" data-mbase=".8"'

# ----- decorative svg: roses in a pot (home, intro) -----
def rose(cx, cy, r, base, dark, light, cls='sway'):
    return (f'<g class="{cls}" style="transform-origin:{cx}px {cy+r}px"><circle cx="{cx}" cy="{cy}" r="{r}" fill="{dark}"/>'
            f'<circle cx="{cx}" cy="{cy+1}" r="{r*.82:.1f}" fill="{base}"/>'
            f'<path d="M{cx-r*.7:.1f} {cy-r*.1:.1f}q{r*.6:.1f} {r*.9:.1f} {r*1.4:.1f} 0" stroke="{dark}" stroke-width="1.6" fill="none" opacity=".7"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*.52:.1f}" fill="{light}" opacity=".9"/>'
            f'<path d="M{cx-r*.35:.1f} {cy+r*.1:.1f}a{r*.38:.1f} {r*.38:.1f} 0 1 1 {r*.7:.1f} 0a{r*.2:.1f} {r*.2:.1f} 0 1 0 -{r*.4:.1f} -{r*.1:.1f}" stroke="{dark}" stroke-width="1.8" fill="none"/></g>')

ARCH_ART = f'''<svg viewBox="0 0 400 540" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
  <defs>
    <path id="leaf" d="M0 0C12-16 12-40 0-62C-12-40-12-16 0 0Z"/>
    <linearGradient id="potg" x1="0" x2="1"><stop offset="0" stop-color="#F0E2DF"/><stop offset=".5" stop-color="#D9C1BF"/><stop offset="1" stop-color="#8C5D5D"/></linearGradient>
    <radialGradient id="halo" cx=".3" cy=".35" r=".7"><stop offset="0" stop-color="#E7B7A8" stop-opacity=".55"/><stop offset="1" stop-color="#E7B7A8" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="108" cy="300" r="180" fill="url(#halo)"/>
  <rect x="0" y="430" width="400" height="110" fill="#2A0A08" opacity=".85"/>
  <path d="M0 430h400" stroke="#D9C1BF" stroke-opacity=".3"/>
  <g stroke="#7a4a44" stroke-width="4" fill="none" stroke-linecap="round">
    <path d="M262 404C250 350 214 320 206 272"/><path d="M262 404C264 340 262 290 262 232"/><path d="M262 404C276 350 312 330 320 282"/>
  </g>
  <g fill="#8C5D5D"><use href="#leaf" transform="translate(240 360) rotate(-58) scale(.8)"/><use href="#leaf" transform="translate(288 352) rotate(58) scale(.8)"/><use href="#leaf" transform="translate(262 312) rotate(-34) scale(.7)" fill="#BF8F8F"/></g>
  {rose(206, 262, 27, '#BE1222', '#4a060c', '#F65C60')}
  {rose(262, 224, 32, '#D81C2C', '#5a080e', '#FF7674', 'sway sway--2')}
  {rose(320, 274, 26, '#A80C1E', '#3c040a', '#E84A52', 'sway sway--3')}
  <path d="M206 404h112l-20 66h-72Z" fill="url(#potg)"/>
  <ellipse cx="262" cy="404" rx="56" ry="11" fill="#1b0605"/>
  <ellipse cx="262" cy="404" rx="57" ry="11.5" fill="none" stroke="#F0E2DF" stroke-width="3" stroke-opacity=".8"/>
  <path d="M232 410l30 14 30-14-6 20h-48Z" fill="#591F12" opacity=".85"/>
  <rect x="82" y="378" width="26" height="62" fill="#D9C1BF"/>
  <ellipse cx="95" cy="440" rx="30" ry="6" fill="#8C5D5D"/>
  <path class="flame" d="M95 372c-8-10-6-20 0-30 6 10 8 20 0 30Z" fill="#F0B79F"/>
  <circle cx="95" cy="360" r="46" fill="#E7B7A8" opacity=".12"/>
</svg>'''


def page_home():
    t = head('Romeo Lane Patna | Dining, Mocktails & Nightlife on Boring Road',
             'Elevated dining, handcrafted mocktails and high-energy nightlife in the heart of Sri Krishnapuri, Patna. Open daily 12:30 PM to 11:45 PM.', 'home')
    t += body_open('home', HOME_SCENE)
    t += f'''<main id="main">

<section class="hero" data-lane="Arrival" aria-labelledby="hero-title">
  <div class="wrap">
    <div class="hero__body">
      <h1 id="hero-title" class="display h1">
        <span class="line"><span style="--i:0">Where Patna’s</span></span>
        <span class="line"><span style="--i:1">Evenings</span></span>
        <span class="line"><span style="--i:2">Come Alive.</span></span>
      </h1>
      <p class="lede enter" style="--d:.8s">Elevated dining, handcrafted mocktails, and high-energy nightlife in the heart of Sri Krishnapuri.</p>
      <div class="hero__cta enter" style="--d:1s">
        <a class="btn btn--lg btn--magnetic" href="reserve.html"><span>Reserve a Table</span>{icon('arrow')}</a>
        <a class="btn btn--lg btn--glass" href="#menu"><span>Explore the Menu</span></a>
      </div>
    </div>
  </div>
  <div class="hero__facts enter" style="--d:1.25s">
    <div class="wrap">
      <ul class="facts">
        <li class="glass glass--pill">{icon('pin')}<span>Boring Road, Sri Krishnapuri</span></li>
        <li class="glass glass--pill">{icon('clock')}<span>Daily, 12:30&nbsp;PM – 11:45&nbsp;PM</span></li>
        <li class="glass glass--pill"><span class="dot" data-open-dot aria-hidden="true"></span><span data-open-status>Open daily from 12:30 PM</span></li>
      </ul>
    </div>
  </div>
</section>

<section class="section intro" data-lane="The House" aria-labelledby="about-title">
  <div class="wrap split">
    <div class="glass panel">
      <h2 id="about-title" class="display h2">An upscale dining and lounge on Boring Road.</h2>
      <div class="orn" aria-hidden="true"><i></i></div>
      <div class="prose">
        <p>Located on Boring Road in Sri Krishnapuri, Romeo Lane Patna brings an upscale, multi-sensory dining and lounge experience to the city. Spread across two thoughtfully designed floors, the space shifts effortlessly with the rhythm of the day, from sun-lit, unhurried lunches and refined family dinners to a vibrant, luxe nightlife destination after dark.</p>
        <p>Blending artistic, European-inspired interiors with warm ambient lighting, Romeo Lane is built for people who appreciate memorable food, curated music, and standout hospitality. Whether you are planning a quiet date night, a celebration with friends, or a weekend night out, every detail is designed to turn an ordinary evening into an occasion.</p>
      </div>
      <a class="btn" href="about.html"><span>Read Our Story</span>{icon('arrow')}</a>
    </div>
    <div class="split__art"><div class="arch" role="img" aria-label="Illustration of a candle and a pot of three roses on a table">{ARCH_ART}</div></div>
  </div>
</section>

<section class="section exp section--tint" data-lane="Experience" aria-labelledby="exp-title">
  <div class="wrap">
    <h2 id="exp-title" class="display h2">One address for lunch, drinks and the late night.</h2>
    <div class="exp__list">
      <article class="exp__row glass glass--lift">
        {icon('plate', 'exp__icon')}
        <h3 class="display h3">Curated Multi-Cuisine Dining</h3>
        <p>From modern twists on Indian classics and tandoor favorites to wood-fired pizzas, Asian stir-fries, and artisanal desserts, our menu brings global flavors together on one table.</p>
      </article>
      <article class="exp__row glass glass--lift">
        {icon('cup', 'exp__icon')}
        <h3 class="display h3">Artisanal Sips &amp; Café Culture</h3>
        <p>Unwind with freshly brewed specialty coffees by day or explore our signature menu of handcrafted, botanical-inspired mocktails and zero-proof creations by night.</p>
      </article>
      <article class="exp__row glass glass--lift">
        {icon('note', 'exp__icon')}
        <h3 class="display h3">Nights, Music &amp; Vibe</h3>
        <p>As the lights dim, Romeo Lane transforms. Settle in for live acoustic sessions, curated weekend DJ sets, and an energetic lounge atmosphere unmatched in Patna.</p>
      </article>
    </div>
  </div>
</section>

<section class="moment" data-lane="Day to Night" data-moment data-stage="0" aria-labelledby="moment-title">
  <div class="moment__stage">
    <div class="moment__sky" aria-hidden="true">
      <div class="orb orb--sun"></div><div class="orb orb--moon"></div>
      <div class="moment__horizon"></div>
    </div>
    <div class="wrap">
      <div class="moment__copy">
        <h2 id="moment-title" class="display h2">From lunch to last call.</h2>
        <div class="moment__items">
          <div class="moment__item"><h3 class="display h3">Lunch</h3><p>Sun-lit, unhurried lunches and refined family dinners, served on a floor made for lingering.</p></div>
          <div class="moment__item"><h3 class="display h3">Dinner</h3><p>Warm ambient lighting, handcrafted mocktails and a menu that brings global flavors to one table.</p></div>
          <div class="moment__item"><h3 class="display h3">After dark</h3><p>The lights dim, live acoustic sessions begin and weekend DJ sets take over the lounge.</p></div>
        </div>
      </div>
    </div>
    <div class="moment__clock" aria-hidden="true"><span data-clock>12:30&nbsp;PM</span><small>Open daily until 11:45&nbsp;PM</small></div>
  </div>
</section>

<section id="menu" class="section" data-lane="The Menu" aria-labelledby="menu-title">
  <div class="wrap">
    <div class="menu__head">
      <h2 id="menu-title" class="display h2">From the kitchen &amp; the bar.</h2>
      <a class="btn btn--glass" href="reserve.html"><span>Reserve a Table</span>{icon('arrow')}</a>
    </div>
    <div class="menu__grid">
      <div class="menu__col glass glass--lift">
        <h3 class="display h3">Tandoor &amp; Indian</h3>
        <div class="dish"><strong>Malai Broccoli</strong><span>Charred in the tandoor, finished with cream and green cardamom.</span></div>
        <div class="dish"><strong>Achari Paneer Tikka</strong><span>Pickle-spiced paneer, mint chutney, pink onion.</span></div>
        <div class="dish"><strong>Galouti Kebab</strong><span>Melt-in-the-mouth minced lamb on a saffron ulte tawa paratha.</span></div>
        <div class="dish"><strong>Dal Makhani, Slow Overnight</strong><span>Black lentils, white butter, a warm kulcha on the side.</span></div>
      </div>
      <div class="menu__col glass glass--lift">
        <h3 class="display h3">Wood-fired &amp; Asian</h3>
        <div class="dish"><strong>Burrata &amp; Roast Tomato Pizza</strong><span>Wood-fired, with basil oil and a slow tomato sauce.</span></div>
        <div class="dish"><strong>Truffle Mushroom Pizza</strong><span>Wild mushrooms, mozzarella, a drizzle of truffle.</span></div>
        <div class="dish"><strong>Thai Basil Stir-fry</strong><span>Wok-tossed vegetables or chicken, chilli, holy basil.</span></div>
        <div class="dish"><strong>Burnt Garlic Noodles</strong><span>Hakka noodles, crisp garlic, spring onion.</span></div>
      </div>
      <div class="menu__col glass glass--lift">
        <h3 class="display h3">Sips &amp; Desserts</h3>
        <div class="dish"><strong>Smoked Plum Fizz</strong><span>Zero-proof. Plum, rosemary smoke, sparkling tonic.</span></div>
        <div class="dish"><strong>Rose &amp; Lychee Cooler</strong><span>Zero-proof. Rose petal, lychee, lime, soda.</span></div>
        <div class="dish"><strong>Hibiscus Ginger Spritz</strong><span>Zero-proof. Hibiscus, ginger, orange peel.</span></div>
        <div class="dish"><strong>Gulab Jamun Cheesecake</strong><span>Baked cheesecake, warm syrup, pistachio.</span></div>
      </div>
    </div>
    <p class="menu__note">Sample menu for this concept site. Dishes change with the season.</p>
  </div>
</section>

<section class="section band" data-lane="Reserve" aria-labelledby="events-title">
  <div class="wrap"><div class="band__panel glass glass--rose">
<div>
      <h2 id="events-title" class="display h2">Host Your Next Celebration at Romeo Lane</h2>
    </div>
    <div>
      <p>Planning a birthday dinner, corporate mixer, or private gathering? Let our team curate the menu, seating, and vibe for an unforgettable night.</p>
      <a class="btn btn--lg btn--magnetic" href="reserve.html"><span>Book Your Table Now</span>{icon('arrow')}</a>
    </div>
  </div></div>
</section>

</main>
{footer()}
</body>
</html>
'''
    return t


FLOOR_DAY = '''<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <circle cx="290" cy="120" r="150" fill="#BF8F8F" opacity=".35"/><circle cx="290" cy="120" r="92" fill="#BF8F8F" opacity=".6"/><circle cx="290" cy="120" r="54" fill="#8C5D5D"/>
  <g stroke="#591F12" stroke-opacity=".35" fill="none"><path d="M0 250h400"/><path d="M30 250 60 300M130 250l-10 50M230 250l10 50M330 250l30 50"/></g>
  <g fill="#591F12" opacity=".8"><rect x="60" y="214" width="90" height="8"/><rect x="100" y="222" width="6" height="28"/><ellipse cx="190" cy="206" rx="22" ry="5"/><path d="M168 206h44l-6 38h-32Z" opacity=".7"/></g>
</svg>'''
FLOOR_NIGHT = '''<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <circle cx="110" cy="110" r="46" fill="#D9C1BF"/><circle cx="128" cy="98" r="40" fill="#2A0A08"/>
  <circle cx="110" cy="110" r="120" fill="#BF8F8F" opacity=".08"/>
  <g fill="#D9C1BF"><circle cx="230" cy="60" r="2"/><circle cx="300" cy="100" r="1.6"/><circle cx="350" cy="50" r="2.2"/><circle cx="260" cy="140" r="1.4"/><circle cx="330" cy="170" r="1.8"/><circle cx="190" cy="30" r="1.4"/><circle cx="380" cy="130" r="1.2"/></g>
  <g stroke="#8C5D5D" stroke-opacity=".55" fill="none"><path d="M0 250h400"/><path d="M20 250 50 300M120 250l-10 50M220 250l10 50M320 250l30 50"/></g>
  <g fill="#BF8F8F" opacity=".75"><rect x="240" y="150" width="3" height="100"/><path d="M215 150h53l-10-26h-33Z"/></g>
  <ellipse cx="241" cy="250" rx="30" ry="5" fill="#BF8F8F" opacity=".4"/>
</svg>'''


def page_about():
    t = head('About | Romeo Lane Patna',
             'An upscale, two-floor dining and lounge on Boring Road, Sri Krishnapuri. European-inspired interiors, warm light, curated music and standout hospitality.', 'about')
    t += body_open('about', INNER_SCENE)
    t += f'''<main id="main">

<section class="page-head" data-lane="Hello" aria-labelledby="page-title">
  <div class="wrap"><div class="page-head__body">
    <h1 id="page-title" class="display h1 h1--page">
      <span class="line"><span style="--i:0">The house on</span></span>
      <span class="line"><span style="--i:1">Boring Road.</span></span>
    </h1>
    <p class="lede enter" style="--d:.6s">An upscale, multi-sensory dining and lounge experience, spread across two thoughtfully designed floors in Sri Krishnapuri.</p>
    <div class="hero__cta enter" style="--d:.8s">
      <a class="btn btn--magnetic" href="reserve.html"><span>Reserve a Table</span>{icon('arrow')}</a>
    </div>
  </div></div>
</section>

<section class="section" data-lane="Our Story" aria-labelledby="story-title">
  <div class="wrap split">
    <div>
      <h2 id="story-title" class="display h2">A space that shifts with the rhythm of the day.</h2>
    </div>
    <div class="prose glass panel">
      <p>Located on Boring Road in Sri Krishnapuri, Romeo Lane Patna brings an upscale, multi-sensory dining and lounge experience to the city. The space shifts effortlessly with the rhythm of the day, from sun-lit, unhurried lunches and refined family dinners to a vibrant, luxe nightlife destination after dark.</p>
      <p>Blending artistic, European-inspired interiors with warm ambient lighting, Romeo Lane is built for people who appreciate memorable food, curated music, and standout hospitality.</p>
      <p>Whether you are planning a quiet date night, a celebration with friends, or a weekend night out, every detail is designed to turn an ordinary evening into an occasion.</p>
    </div>
  </div>
</section>

<section class="section section--tint" data-lane="Two Floors" aria-labelledby="floors-title">
  <div class="wrap">
    <h2 id="floors-title" class="display h2">Two floors, one long evening.</h2>
    <div class="floors">
      <article class="floor glass glass--rose">
        {FLOOR_DAY}
        <h3 class="display h3">First floor, the dining room</h3>
        <p>Sun-lit, unhurried lunches and refined family dinners, with the full multi-cuisine menu and café-style coffees through the afternoon.</p>
      </article>
      <article class="floor glass glass--wine">
        {FLOOR_NIGHT}
        <h3 class="display h3">Second floor, the lounge</h3>
        <p>Warm ambient lighting, the mocktail bar, live acoustic sessions and curated weekend DJ sets once the lights dim.</p>
      </article>
    </div>
  </div>
</section>

<section class="section" data-lane="What We Care About" aria-labelledby="care-title">
  <div class="wrap">
    <h2 id="care-title" class="display h2">What we care about.</h2>
    <div class="principles">
      <div class="principle glass glass--lift"><h3 class="display h3">Memorable food</h3><p>Modern twists on Indian classics, tandoor favorites, wood-fired pizzas, Asian stir-fries and artisanal desserts, all on one table.</p></div>
      <div class="principle glass glass--lift"><h3 class="display h3">Handcrafted sips</h3><p>Freshly brewed specialty coffees by day. Botanical-inspired mocktails and zero-proof creations by night.</p></div>
      <div class="principle glass glass--lift"><h3 class="display h3">Standout hospitality</h3><p>A team that curates the menu, seating and music around your plans, from a quiet date night to a private gathering.</p></div>
    </div>
  </div>
</section>

<section class="section" aria-label="In a line">
  <div class="wrap">
    <p class="quote">Every detail is designed to turn an ordinary evening into an occasion.</p>
  </div>
</section>

<section class="section band" data-lane="Reserve" aria-labelledby="events-title">
  <div class="wrap"><div class="band__panel glass glass--rose">
<div><h2 id="events-title" class="display h2">Host Your Next Celebration at Romeo Lane</h2></div>
    <div>
      <p>Planning a birthday dinner, corporate mixer, or private gathering? Let our team curate the menu, seating, and vibe for an unforgettable night.</p>
      <a class="btn btn--lg btn--magnetic" href="reserve.html"><span>Book Your Table Now</span>{icon('arrow')}</a>
    </div>
  </div></div>
</section>

</main>
{footer()}
</body>
</html>
'''
    return t


MAP = '''<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Schematic map: Romeo Lane is on Boring Road in Sri Krishnapuri, Patna">
  <defs><pattern id="blk" width="40" height="40" patternUnits="userSpaceOnUse"><rect x="4" y="4" width="32" height="32" fill="#40110D" opacity=".55"/></pattern>
  <radialGradient id="glow" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#E7B7A8" stop-opacity=".45"/><stop offset="1" stop-color="#E7B7A8" stop-opacity="0"/></radialGradient>
  <path id="rd" d="M-20 330C90 280 190 230 420 140"/></defs>
  <rect width="400" height="400" fill="url(#blk)"/>
  <g stroke="#8C5D5D" stroke-width="3" stroke-opacity=".7" fill="none"><path d="M60-10 120 410"/><path d="M200-10 250 410"/><path d="M330-10 360 410"/><path d="M-10 90 410 60"/><path d="M-10 380 410 340"/></g>
  <use href="#rd" stroke="#D9C1BF" stroke-width="16" stroke-opacity=".9" fill="none" stroke-linecap="round"/>
  <use href="#rd" stroke="#591F12" stroke-width="1.5" stroke-dasharray="10 9" fill="none"/>
  <text font-family="Instrument Sans, sans-serif" font-size="15" font-weight="600" fill="#40110D" letter-spacing=".5"><textPath href="#rd" startOffset="6%" side="left">Boring Road</textPath></text>
  <circle cx="232" cy="224" r="120" fill="url(#glow)"/>
  <g class="pin" transform="translate(232 224)"><path d="M0 0c-18-22-26-34-26-48a26 26 0 0 1 52 0c0 14-8 26-26 48Z" fill="#D9C1BF" stroke="#40110D" stroke-width="2"/><circle cx="0" cy="-48" r="9" fill="#591F12"/></g>
  <text x="232" y="250" text-anchor="middle" font-family="Bodoni Moda, serif" font-size="18" fill="#D9C1BF">Romeo Lane</text>
</svg>'''


def page_contact():
    t = head('Contact | Romeo Lane Patna',
             'Find Romeo Lane on Boring Road, Sri Krishnapuri, Patna. Open daily 12:30 PM to 11:45 PM. Call, email or message us on Instagram.', 'contact')
    t += body_open('contact', INNER_SCENE)
    t += f'''<div id="live" class="vh" aria-live="polite"></div>
<main id="main">

<section class="page-head" data-lane="Hello" aria-labelledby="page-title">
  <div class="wrap"><div class="page-head__body">
    <h1 id="page-title" class="display h1 h1--page">
      <span class="line"><span style="--i:0">Find us on</span></span>
      <span class="line"><span style="--i:1">Boring Road.</span></span>
    </h1>
    <p class="lede enter" style="--d:.6s">Open every day from 12:30 PM to 11:45 PM, on the first and second floor of B-9, SK Puri.</p>
    <div class="hero__cta enter" style="--d:.8s">
      <a class="btn btn--magnetic" href="tel:+919199966935"><span>Call +91 91999 66935</span>{icon('phone')}</a>
    </div>
  </div></div>
</section>

<section class="section section--tint" data-lane="Find Us" aria-labelledby="visit-title">
  <div class="wrap contact">
    <div class="info glass">
      <h2 id="visit-title" class="display h2">Visit &amp; reach us.</h2>
      <div class="info__row">{icon('pin')}<div><h3>Address</h3><address>1st &amp; 2nd Floor, B-9, SK Puri,<br>Boring Road, Sri Krishnapuri,<br>Patna, Bihar 800001</address></div></div>
      <div class="info__row">{icon('clock')}<div><h3>Hours</h3><p>Monday – Sunday<br>12:30&nbsp;PM – 11:45&nbsp;PM</p><span class="status glass glass--pill"><span class="dot" data-open-dot aria-hidden="true"></span><span data-open-status>Open daily from 12:30 PM</span></span></div></div>
      <div class="info__row">{icon('phone')}<div><h3>Phone</h3><ul>
        <li><a class="link" href="tel:+919199966935">+91 91999 66935</a><button class="copy" type="button" data-copy="+91 91999 66935" aria-label="Copy +91 91999 66935">Copy</button></li>
        <li><a class="link" href="tel:+919199966936">+91 91999 66936</a><button class="copy" type="button" data-copy="+91 91999 66936" aria-label="Copy +91 91999 66936">Copy</button></li></ul></div></div>
      <div class="info__row">{icon('mail')}<div><h3>Email</h3><p><a class="link" href="mailto:romeolane.patna@gmail.com">romeolane.patna@gmail.com</a></p></div></div>
      <div class="info__row">{icon('insta')}<div><h3>Instagram</h3><p><a class="link" href="https://www.instagram.com/romeolanepatna/" target="_blank" rel="noopener">@romeolanepatna</a></p></div></div>
    </div>
    <div class="map">{MAP}
      <a class="btn btn--sm map__cta" href="https://www.google.com/maps/search/?api=1&amp;query=Romeo+Lane+Patna+Boring+Road+Sri+Krishnapuri" target="_blank" rel="noopener"><span>Get Directions</span>{icon('arrow')}</a>
    </div>
  </div>
</section>

<section class="section" data-lane="Write to Us" aria-labelledby="msg-title">
  <div class="wrap split split--flip">
    <div>
      <h2 id="msg-title" class="display h2">Send us a message.</h2>
      <p class="lede" style="margin-top:1.4rem">Questions about the menu, a private event or a group booking? Write to us and the team replies the same day. To book a table, use the reservation form.</p>
      <a class="btn" style="margin-top:2rem" href="reserve.html"><span>Reserve a Table</span>{icon('arrow')}</a>
    </div>
    <div class="form-panel glass" id="contact-panel">
      <form class="form form-intro" id="contact-form" novalidate style="margin-top:0">
        <div class="field"><label for="c-name">Name</label><input id="c-name" name="name" type="text" autocomplete="name" placeholder="Your full name…"><span class="err" role="alert"></span></div>
        <div class="row2">
          <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" spellcheck="false" placeholder="name@example.com…"><span class="err" role="alert"></span></div>
          <div class="field"><label for="c-phone">Phone <span class="hint" >(optional)</span></label><input id="c-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="91999 66935…"></div>
        </div>
        <div class="field"><label for="c-msg">Message</label><textarea id="c-msg" name="message" autocomplete="off" placeholder="Tell us about your plans…"></textarea><span class="err" role="alert"></span></div>
        <div class="form__foot"><button class="btn" type="submit"><span>Send Message</span>{icon('arrow')}</button></div>
      </form>
      <div class="done" role="status">
        <svg class="tick" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--maroon)"><circle cx="24" cy="24" r="20"/><path d="m15 25 6 6 12-14"/></svg>
        <h2 id="contact-done-title" class="display h3" tabindex="-1" style="margin-top:1rem">Message ready to send.</h2>
        <p style="margin-top:.8rem;color:var(--text-soft)">This is a concept site, so nothing was sent. To reach the team, call <a class="link" href="tel:+919199966935">+91 91999 66935</a> or email <a class="link" href="mailto:romeolane.patna@gmail.com">romeolane.patna@gmail.com</a>.</p>
      </div>
    </div>
  </div>
</section>

</main>
{footer()}
</body>
</html>
'''
    return t


def chip(name, value, label, extra=''):
    return f'<label class="chip"><input type="radio" name="{name}" value="{value}"{extra}><span>{label}</span></label>'


def page_reserve():
    t = head('Reserve a Table | Romeo Lane Patna',
             'Reserve a table at Romeo Lane Patna on Boring Road. Choose a date, time and seating for lunch, dinner or a late night out.', 'reserve')
    t += body_open('reserve', INNER_SCENE)
    t += f'''<main id="main">

<section class="page-head" data-lane="Hello" aria-labelledby="page-title">
  <div class="wrap"><div class="page-head__body">
    <h1 id="page-title" class="display h1 h1--page">
      <span class="line"><span style="--i:0">Reserve</span></span>
      <span class="line"><span style="--i:1">a table.</span></span>
    </h1>
    <p class="lede enter" style="--d:.6s">Choose a date, a time and a floor. We hold your table and confirm by phone. Open daily from 12:30 PM to 11:45 PM.</p>
  </div></div>
</section>

<section class="section" data-lane="Your Table" aria-labelledby="form-title" style="padding-top:clamp(3rem,6vw,5rem)">
  <div class="wrap reserve">
    <div class="form-panel glass" id="reserve-panel">
      <div class="form-intro">
        <h2 id="form-title" class="display h2" style="font-size:clamp(2rem,3.6vw,3rem)">Your table</h2>
        <p class="hint">Fields marked with an asterisk are required.</p>
      </div>
      <form class="form" id="reserve-form" novalidate>
        <div class="row2">
          <div class="field"><label for="date">Date *</label><input id="date" name="date" type="date" autocomplete="off" required><span class="err" role="alert"></span></div>
          <div class="field"><span class="label" id="guests-label">Guests *</span>
            <div class="stepper" role="group" aria-labelledby="guests-label">
              <button type="button" id="guests-minus" aria-label="One fewer guest">{icon('minus')}</button>
              <output id="guests-out" aria-live="polite">2</output>
              <button type="button" id="guests-plus" aria-label="One more guest">{icon('plus')}</button>
            </div>
            <input type="hidden" name="guests" value="2">
            <p class="hint" id="guests-more" hidden>Parties of 10 or more: please call <a class="link" href="tel:+919199966935">+91 91999 66935</a> so we can plan seating.</p>
          </div>
        </div>

        <fieldset id="slots-fs">
          <legend>Time *</legend>
          <div class="slots" id="slots"></div>
          <noscript><div class="field"><label for="time-ns">Time (12:30 PM – 11:00 PM)</label><input id="time-ns" name="time" type="time" min="12:30" max="23:00" step="1800"></div></noscript>
          <span class="err" role="alert"></span>
        </fieldset>

        <fieldset>
          <legend>Where would you like to sit?</legend>
          <div class="chips chips--wide">
            {chip('seating', 'First floor dining', 'First floor dining')}
            {chip('seating', 'Second floor lounge', 'Second floor lounge')}
            {chip('seating', 'No preference', 'No preference')}
          </div>
        </fieldset>

        <fieldset>
          <legend>Your details</legend>
          <div class="form" style="margin-top:0">
            <div class="row2">
              <div class="field"><label for="r-name">Name *</label><input id="r-name" name="name" type="text" autocomplete="name" placeholder="Name for the booking…" required><span class="err" role="alert"></span></div>
              <div class="field"><label for="r-phone">Phone *</label><input id="r-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="91999 66935…" required><span class="err" role="alert"></span></div>
            </div>
            <div class="row2">
              <div class="field"><label for="r-email">Email <span class="hint">(optional)</span></label><input id="r-email" name="email" type="email" autocomplete="email" spellcheck="false" placeholder="name@example.com…"><span class="err" role="alert"></span></div>
              <div class="field"><label for="r-occ">Occasion <span class="hint">(optional)</span></label>
                <select id="r-occ" name="occasion" autocomplete="off"><option value="">Just dinner</option><option>Date night</option><option>Birthday</option><option>Family dinner</option><option>Corporate mixer</option><option>Celebration with friends</option><option>Something else</option></select></div>
            </div>
            <div class="field"><label for="r-notes">Anything we should know? <span class="hint">(optional)</span></label><textarea id="r-notes" name="notes" autocomplete="off" placeholder="Allergies, a cake, a window seat…"></textarea></div>
          </div>
        </fieldset>

        <div class="form__foot">
          <button class="btn btn--lg btn--magnetic" type="submit"><span>Request This Table</span>{icon('arrow')}</button>
          <p>This is a concept site. Your request is not sent anywhere.</p>
        </div>
      </form>

      <div class="done" role="status">
        <svg class="tick" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="20"/><path d="m15 25 6 6 12-14"/></svg>
        <h2 id="done-title" class="display h2" tabindex="-1" style="font-size:clamp(2rem,3.6vw,3rem)">Thank you, <span id="done-name"></span>.</h2>
        <p>Here is the table you asked for. On the real site, we would call to confirm.</p>
        <dl class="done__list">
          <div><dt>Date</dt><dd id="done-date"></dd></div>
          <div><dt>Time</dt><dd id="done-time"></dd></div>
          <div><dt>Party</dt><dd id="done-guests"></dd></div>
          <div><dt>Seating</dt><dd id="done-seat"></dd></div>
        </dl>
        <p class="hint" style="font-size:1rem">Demo only: nothing was sent. To book a real table, call <a class="link" href="tel:+919199966935">+91 91999 66935</a>.</p>
        <p style="margin-top:1.4rem"><button class="btn btn--sm" type="button" id="reset-booking"><span>Plan Another Table</span></button></p>
      </div>
    </div>

    <aside class="aside" aria-label="Your booking and visit details">
      <div class="summary glass glass--rose" aria-live="polite">
        <h2 class="display">Your table</h2>
        <dl>
          <div><dt>Date</dt><dd id="sum-date" class="is-empty">Pick a date</dd></div>
          <div><dt>Party</dt><dd id="sum-guests">2 guests</dd></div>
          <div><dt>Time</dt><dd id="sum-time" class="is-empty">Pick a time</dd></div>
          <div><dt>Seating</dt><dd id="sum-seat" class="is-empty">No preference yet</dd></div>
        </dl>
      </div>
      <div class="aside__note">
        <p>Open daily, 12:30&nbsp;PM – 11:45&nbsp;PM.<br>1st &amp; 2nd Floor, B-9, SK Puri, Boring Road, Sri Krishnapuri, Patna.</p>
        <p style="margin-top:.8rem">Planning a birthday, corporate mixer or private gathering? <a class="link" href="contact.html">Contact the team</a> and we will curate the menu, seating and vibe.</p>
      </div>
    </aside>
  </div>
</section>

</main>
{footer()}
</body>
</html>
'''
    return t


(OUT / 'index.html').write_text(page_home())
(OUT / 'about.html').write_text(page_about())
(OUT / 'contact.html').write_text(page_contact())
(OUT / 'reserve.html').write_text(page_reserve())

(OUT / 'assets' / 'favicon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#40110D"/><g fill="none" stroke="#D9C1BF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 26V15a9 9 0 0 1 18 0v11"/><path d="M16 26V15M11.8 26l2.6-11M20.2 26l-2.6-11M5 26h22"/></g></svg>''')
print('built')
