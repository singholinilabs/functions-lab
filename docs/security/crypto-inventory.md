# Crypto inventory and post-quantum readiness

Last checked: 5 December 2026 (Claude, from the code on main at 67da7e8 and the vendors' public pages).
Update this file whenever crypto, hosting or a library changes. © 2026 Parminder Singh. All rights reserved.

## Why this file exists

A future quantum computer could break today's public-key crypto (RSA and elliptic curves). Attackers can record traffic now and try to decrypt it later ("harvest now, decrypt later"). Hashes and symmetric ciphers (SHA-256, AES-256) stay strong. NIST finalised the replacement standards in August 2024: FIPS 203 ML-KEM (key exchange), FIPS 204 ML-DSA and FIPS 205 SLH-DSA (signatures). The NSA's CNSA 2.0 timeline (all US national security systems quantum-resistant by 2035) is a direction for us, not a legal duty.

## 1. Every place the app uses crypto

| Where | What | Algorithm | Quantum risk | Status |
|---|---|---|---|---|
| Browser to class server (`*.workers.dev`, Cloudflare) | TLS 1.3 key exchange | X25519MLKEM768 hybrid when the browser supports it (Chrome 131+, Edge 131+, Firefox 132+) | Low | Cloudflare lists `*.workers.dev` as covered for post-quantum key agreement. Not measured from this cloud machine (its OpenSSL 3.0 cannot offer ML-KEM). |
| Browser to site (`singholinilabs.github.io`, GitHub Pages) | TLS key exchange | Not confirmed | Unknown | **To check:** on a PC, open radar.cloudflare.com/post-quantum, "Website support", and test singholinilabs.github.io. Write the result here with the date. |
| Browser to collector (`fms-collector`, Cloudflare Workers) | TLS 1.3 | Same as the class server | Low | Same as the class server. |
| TLS certificates (both hosts) | Signatures that prove the site is real | ECDSA or RSA (set by the host) | Not urgent | Only matters at the moment of connection, so it cannot be "harvested". Hosts plan post-quantum certificates; nothing for us to do. |
| Owner secret | Stored as a Cloudflare secret; compared as SHA-256 hashes with a constant-time compare | SHA-256 | Low | Fine. Long passphrase is the real protection. |
| School admin keys (`ak_`), teacher keys (`tk_`) | 24 random bytes (192 bits) from `crypto.getRandomValues`; only the SHA-256 hash is stored | SHA-256 | Low | Fine. 192-bit random keys stay strong even against quantum search (about 96-bit effective). |
| Student sessions (`st_`) | 24 random bytes; SHA-256 hash stored; 14 days | SHA-256 | Low | Fine. |
| Student PINs | PBKDF2-HMAC-SHA-256, 100,000 iterations, 16-byte random salt per student | PBKDF2 | Low for quantum; PINs are short, so the real defence is the rate limits | Fine. The weak point is PIN length (6 digits), handled by lockouts, not by crypto. |
| Network addresses (rate limits, collector) | Salted SHA-256, truncated | SHA-256 | Low | Fine. |
| Database at rest (Cloudflare D1), backups (R2) | Encrypted by Cloudflare | AES (vendor managed) | Low | Vendor managed. |
| Our own signatures | None. The app signs nothing with RSA or ECC. | none | none | Keep it that way. If signing is ever needed, use ML-DSA (Workers Web Crypto supports ML-DSA behind the `webcrypto_modern_algorithms` flag). |

## 2. What is post-quantum safe today

- Everything we store: hashes, random keys, PBKDF2 PINs. No RSA or ECC of our own anywhere.
- Traffic to the class server and the collector, when the student uses a current browser.

## 3. What is not (yet), and the plan

1. **The site on GitHub Pages:** not confirmed. Next step: run the Radar check above. If it is not post-quantum, the fix is a custom domain served through Cloudflare (Pages or a Worker), which also lets robots.txt and the crawler switch work. Needs his decision (cost).
2. **Old browsers** (old school Chromebooks, old iPads): fall back to classic X25519. Nothing the app can do; schools keep devices updated.
3. **Crypto agility:** algorithm names live in `tools/learn-backend/src/worker-v2.js` (`sha`, `pinHash`, `ITER`). Keep them there, in one place.
4. **Least data:** student records are the data that must stay secret for years. The privacy draft lists what is kept. Still to build before real students: delete a student or a class, and automatic deletion after a set time (see docs/legal/compliance-checklist.md).

## 4. How to re-check

- Browser: Chrome DevTools > Security tab shows the key exchange for the open site.
- Any host: radar.cloudflare.com/post-quantum (browser check and website check).
- Code: search for `crypto.subtle`, `getRandomValues`, `PBKDF2`, `RSA`, `ECDSA` in `tools/` and `src/`. Today only the first three appear.
