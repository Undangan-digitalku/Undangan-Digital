import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import { getFirestore, collection, addDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    // Informasi undangan diambil dari HTML. Ubah teks/data-* di HTML, bukan di JS.
    const $ = (selector) => document.querySelector(selector);
    const textOf = (id) => document.getElementById(id)?.textContent.trim() || '';
    const countdownSection = document.getElementById('countdown');
    const getEventDate = () => {
      const date = countdownSection.dataset.date;
      const time = countdownSection.dataset.time || '08:00:00';
      return `${date}T${time}+07:00`;
    };
    const getEventEndDate = () => {
      const date = countdownSection.dataset.date;
      const time = countdownSection.dataset.endTime || '14:00:00';
      return `${date}T${time}+07:00`;
    };
    const coupleTitle = textOf('hero-couple-title') || textOf('cover-couple-names') || 'Pernikahan';

    // Contoh ucapan hanya untuk pratinjau saat Firebase belum tersedia.
    const seedWishes = [
      { id: 'seed-1', name: 'Alya & Dimas', status: 'Hadir', guests: 2, message: 'Barakallahu lakuma wa baraka ‘alaikuma wa jama’a bainakuma fii khair. Selamat menempuh hidup baru!', createdAt: Date.now() - 1000 * 60 * 40 },
      { id: 'seed-2', name: 'Bapak Hendra Kusuma', status: 'Hadir', guests: 2, message: 'Selamat berbahagia untuk kedua mempelai. InsyaAllah kami sekeluarga hadir.', createdAt: Date.now() - 1000 * 60 * 180 },
      { id: 'seed-3', name: 'Siti Nurhaliza', status: 'Masih Ragu', guests: 1, message: 'Semoga selalu diberi kelancaran sampai hari H.', createdAt: Date.now() - 1000 * 60 * 60 * 7 },
      { id: 'seed-4', name: 'Raka Pratama', status: 'Tidak Hadir', guests: 0, message: 'Mohon maaf belum bisa hadir. Doa terbaik selalu untuk kedua mempelai.', createdAt: Date.now() - 1000 * 60 * 60 * 24 }
    ];

    // Utilitas Toast & Fallback SVG
    let toastTimer = null;
    function showToast(msg) {
      const toast = document.getElementById('toast-notification');
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
    }

    function copyText(text, successMsg) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.className = 'sr-only';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch (e) {
        showToast('Gagal menyalin teks');
      }
      document.body.removeChild(textarea);
    }

    // --- Nama Tamu dari URL (?to=) ---
    function initGuestAndContent() {
      const params = new URLSearchParams(window.location.search);
      const guestParam = params.get('to');
      const guestName = guestParam ? guestParam.replace(/\+/g, ' ').trim() : 'Tamu Undangan';
      const guestDisplay = document.getElementById('guest-name-display');
      if (guestDisplay) guestDisplay.textContent = guestName;
      const rsvpName = document.getElementById('rsvp-name');
      if (guestParam && rsvpName) rsvpName.value = guestName;
    }

    // --- Buka Undangan & Audio Web API ---
    let audioCtx = null;
    let isMusicPlaying = false;
    let musicInterval = null;
    const MELODY = [261.63, 329.63, 392.00, 493.88, 523.25, 493.88, 392.00, 329.63, 293.66, 349.23, 440.00, 523.25, 440.00, 349.23];
    let melodyIdx = 0;

    function playNote(freq) {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 2.3);
    }

    function updateMusicIcon() {
      document.getElementById('music-icon-playing').classList.toggle('hidden', !isMusicPlaying);
      document.getElementById('music-icon-paused').classList.toggle('hidden', isMusicPlaying);
    }

    function startMusic() {
      if (!audioCtx) {
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioClass) return;
        audioCtx = new AudioClass();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (isMusicPlaying) return;
      isMusicPlaying = true;
      updateMusicIcon();
      playNote(MELODY[melodyIdx++ % MELODY.length]);
      musicInterval = setInterval(() => {
        if (isMusicPlaying) playNote(MELODY[melodyIdx++ % MELODY.length]);
      }, 980);
    }

    function toggleMusic() {
      if (isMusicPlaying) {
        isMusicPlaying = false;
        clearInterval(musicInterval);
        updateMusicIcon();
      } else {
        startMusic();
      }
    }

    // --- Hitung Mundur & Simpan Kalender ---
    function initCountdownAndCalendar() {
      const targetMs = new Date(getEventDate()).getTime();
      if (!Number.isFinite(targetMs)) { showToast('Format tanggal di HTML tidak valid.'); return; }
      const dateLabel = document.getElementById('countdown-date-label');
      const date = new Date(getEventDate());
      const dateText = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(date);
      if (dateLabel) dateLabel.textContent = `${dateText} • ${countdownSection.dataset.time || '08:00'} WIB`;
      const shortDate = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(date).replaceAll('/', ' . ');
      const coverDate = document.getElementById('cover-date');
      const heroDate = document.getElementById('hero-date-text');
      if (coverDate) coverDate.textContent = dateText.charAt(0).toUpperCase() + dateText.slice(1);
      if (heroDate) heroDate.textContent = shortDate;
      document.querySelectorAll('.event-date-label').forEach((el) => { el.textContent = dateText.charAt(0).toUpperCase() + dateText.slice(1); });
      const tick = () => {
        const diff = Math.max(0, targetMs - Date.now());
        document.getElementById('cd-days').textContent = String(Math.floor(diff / 86400000)).padStart(2, '0');
        document.getElementById('cd-hours').textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, '0');
        document.getElementById('cd-minutes').textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, '0');
        document.getElementById('cd-seconds').textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
      };
      tick(); setInterval(tick, 1000);
      const toCalStamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
      const calendarTitle = countdownSection.dataset.calendarTitle || `Pernikahan ${coupleTitle}`;
      const calendarLocation = countdownSection.dataset.calendarLocation || '';
      const calendarDetails = countdownSection.dataset.calendarDetails || '';
      const startIso = getEventDate(), endIso = getEventEndDate();
      document.getElementById('gcal-btn').href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(calendarTitle)}&dates=${toCalStamp(startIso)}/${toCalStamp(endIso)}&details=${encodeURIComponent(calendarDetails)}&location=${encodeURIComponent(calendarLocation)}`;
      document.getElementById('download-ics-btn').addEventListener('click', () => {
        const ics = ['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',`DTSTART:${toCalStamp(startIso)}`,`DTEND:${toCalStamp(endIso)}`,`SUMMARY:${calendarTitle}`,`DESCRIPTION:${calendarDetails}`,`LOCATION:${calendarLocation}`,'END:VEVENT','END:VCALENDAR'].join('\r\n');
        const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob); const link = document.createElement('a');
        link.href = url; link.download = 'Pernikahan.ics'; link.click(); URL.revokeObjectURL(url);
        showToast('Kalender (.ics) berhasil diunduh!');
      });
    }

    // --- Galeri & Lightbox ---
    // Foto dan caption diatur langsung dari elemen HTML, bukan dari konfigurasi JS.
    let activeSlide = 0;
    function initGallery() {
      const grid = document.getElementById('gallery-grid');
      const modal = document.getElementById('lightbox-modal');
      const imgEl = document.getElementById('lightbox-img');
      const capEl = document.getElementById('lightbox-caption');
      const countEl = document.getElementById('lightbox-counter');
      const tiles = Array.from(grid.querySelectorAll('.gallery-tile'));

      if (!tiles.length) return;

      const getSlideData = (index) => {
        const tile = tiles[index];
        const image = tile.querySelector('img');
        return {
          src: image ? image.getAttribute('src') : '',
          alt: image ? image.getAttribute('alt') : 'Foto galeri',
          caption: tile.dataset.caption || (image ? image.alt : '') || ''
        };
      };

      const renderSlide = () => {
        const total = tiles.length;
        activeSlide = (activeSlide + total) % total;
        const current = getSlideData(activeSlide);
        imgEl.removeAttribute('src');
        imgEl.src = current.src;
        imgEl.alt = current.alt;
        capEl.textContent = current.caption;
        countEl.textContent = `${activeSlide + 1} / ${total}`;
      };

      tiles.forEach((tile, index) => {
        tile.addEventListener('click', () => {
          activeSlide = index;
          renderSlide();
          modal.classList.add('open');
        });
      });

      document.getElementById('lightbox-close').addEventListener('click', () => modal.classList.remove('open'));
      document.getElementById('lightbox-prev').addEventListener('click', () => { activeSlide--; renderSlide(); });
      document.getElementById('lightbox-next').addEventListener('click', () => { activeSlide++; renderSlide(); });
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
      document.addEventListener('keydown', (e) => {
        if (!modal.classList.contains('open')) return;
        if (e.key === 'Escape') modal.classList.remove('open');
        if (e.key === 'ArrowLeft') { activeSlide--; renderSlide(); }
        if (e.key === 'ArrowRight') { activeSlide++; renderSlide(); }
      });
    }

    // --- Amplop Digital (Transfer, QRIS Canvas, Kado) ---
    function initDigitalEnvelope() {
      const container = document.getElementById('bank-cards-container');
      const copyIconSvg = `<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>`;
      const checkIconSvg = `<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>`;

      const accounts = Array.from(container.querySelectorAll('.bank-account-data')).map((el) => ({
        bank: el.dataset.bank || 'Bank', code: el.dataset.code || '', theme: el.dataset.theme || 'bca',
        label: el.dataset.label || 'DEBIT', number: el.dataset.number || '',
        displayNumber: el.dataset.displayNumber || el.dataset.number || '', holder: el.dataset.holder || ''
      }));
      container.querySelectorAll('.bank-account-data').forEach((el) => el.remove());
      accounts.forEach((acc) => {
        const item = document.createElement('div');
        item.className = 'atm-card-item';

        const card = document.createElement('div');
        card.className = `atm-card atm-theme-${acc.theme || 'bca'}`;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', `Salin nomor rekening ${acc.bank}`);

        card.innerHTML = `
          <div class="atm-card-sheen"></div>
          <svg class="atm-card-pattern" viewBox="0 0 400 252" fill="none" preserveAspectRatio="none">
            <path d="M-20 190 C90 120, 210 240, 420 110" stroke="#FFFFFF" stroke-width="1.5" stroke-opacity="0.45" />
            <path d="M-20 215 C110 140, 230 260, 420 135" stroke="#FFFFFF" stroke-width="1.2" stroke-opacity="0.32" />
            <circle cx="355" cy="48" r="95" stroke="#FFFFFF" stroke-width="1" stroke-opacity="0.2" />
            <circle cx="355" cy="48" r="130" stroke="#FFFFFF" stroke-width="1" stroke-opacity="0.12" />
          </svg>

          <div class="atm-card-top">
            <div class="atm-card-meta">
              <span class="atm-card-label">${acc.label || 'DEBIT'}</span>
              <svg class="atm-nfc-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <path d="M8.5 14.5a4 4 0 000-5" />
                <path d="M12 17a7.5 7.5 0 000-10" />
                <path d="M15.5 19.5a11 11 0 000-15" />
              </svg>
            </div>
            <span class="atm-bank-wordmark ${acc.theme || ''}">${acc.code}</span>
          </div>

          <div class="atm-card-middle">
            <svg class="atm-emv-chip" viewBox="0 0 54 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="1" y="1" width="52" height="38" rx="6" fill="url(#emvGrad)" stroke="#7A5F24" stroke-width="1.2"/>
              <path d="M1 14H17M1 26H17M37 14H53M37 26H53M17 1V39M37 1V39M17 20H37" stroke="#6E5520" stroke-width="1.2" stroke-opacity="0.7"/>
              <rect x="19" y="12" width="16" height="16" rx="3" stroke="#6E5520" stroke-width="1.1" stroke-opacity="0.55"/>
              <defs>
                <linearGradient id="emvGrad" x1="0" y1="0" x2="54" y2="40" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#F6E2A5"/>
                  <stop offset="0.5" stop-color="#D4AF5F"/>
                  <stop offset="1" stop-color="#B08935"/>
                </linearGradient>
              </defs>
            </svg>
            <p class="atm-card-number">${acc.displayNumber || acc.number}</p>
          </div>

          <div class="atm-card-bottom">
            <div class="min-w-0">
              <span class="atm-holder-caption">Pemilik Rekening</span>
              <p class="atm-holder-name">${acc.holder}</p>
            </div>
            <div class="atm-card-emblem">
              <span class="atm-monogram-tag">${(textOf('hero-monogram') || 'R&F')}</span>
              <div class="atm-circles" aria-hidden="true">
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        `;

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-sage atm-copy-btn';
        copyBtn.innerHTML = `${copyIconSvg}<span>Salin Nomor</span>`;

        let resetTimer = null;
        const handleCopy = () => {
          copyText(acc.number, 'Nomor rekening berhasil disalin!');
          copyBtn.classList.add('copied');
          copyBtn.innerHTML = `${checkIconSvg}<span>Nomor Tersalin ✓</span>`;
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            copyBtn.classList.remove('copied');
            copyBtn.innerHTML = `${copyIconSvg}<span>Salin Nomor</span>`;
          }, 2200);
        };

        copyBtn.addEventListener('click', handleCopy);
        card.addEventListener('click', handleCopy);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCopy();
          }
        });

        item.appendChild(card);
        item.appendChild(copyBtn);
        container.appendChild(item);
      });

      document.getElementById('copy-address-btn').addEventListener('click', () => {
        const recipient = textOf('gift-recipient');
        const phone = textOf('gift-phone');
        const address = textOf('gift-address');
        copyText(`${recipient} (${phone})\n${address}`, 'Alamat pengiriman kado disalin!');
      });

      // Tab switcher
      const tabBtns = document.querySelectorAll('.gift-tab-btn');
      const panels = document.querySelectorAll('.gift-panel');
      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.giftTab;
          tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
          panels.forEach((p) => p.classList.toggle('active', p.id === `panel-${target}`));
        });
      });

      // QRIS image source is managed directly in HTML (img#qris-image).
      // This handler only downloads the image selected in the HTML.
      document.getElementById('download-qris-btn').addEventListener('click', () => {
        const qrisImage = document.getElementById('qris-image');
        const source = qrisImage.getAttribute('src');
        if (!source) {
          showToast('Tambahkan src gambar QRIS pada HTML terlebih dahulu.');
          return;
        }
        const link = document.createElement('a');
        link.href = qrisImage.src;
        link.download = 'QRIS-Wedding-Riski-Fadia.png';
        link.target = '_blank';
        link.click();
      });
    }

    // --- RSVP & Komentar Realtime (Firebase Firestore) ---
    let allWishes = [...seedWishes];
    let currentFilter = 'Semua';
    let firestoreCollectionRef = null;
    let currentUser = null;

    function escapeHtml(str = '') {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    function relativeTime(ts) {
      const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (s < 60) return 'Baru saja';
      const m = Math.floor(s / 60);
      if (m < 60) return `${m} menit lalu`;
      const h = Math.floor(m / 60);
      if (h < 24) return `${h} jam lalu`;
      return `${Math.floor(h / 24)} hari lalu`;
    }

    function renderWishes() {
      document.getElementById('stat-hadir').textContent = allWishes.filter((w) => w.status === 'Hadir').length;
      document.getElementById('stat-ragu').textContent = allWishes.filter((w) => w.status === 'Masih Ragu').length;
      document.getElementById('stat-tidak').textContent = allWishes.filter((w) => w.status === 'Tidak Hadir').length;
      document.getElementById('total-wishes-count').textContent = allWishes.length;

      const listEl = document.getElementById('wishes-list');
      const filtered = currentFilter === 'Semua' ? allWishes : allWishes.filter((w) => w.status === currentFilter);

      if (!filtered.length) {
        listEl.innerHTML = `<div class="rounded-2xl border border-dashed border-[#E6DDD0] bg-white p-8 text-center text-sm text-[#5C5248]">Belum ada ucapan pada kategori "${escapeHtml(currentFilter)}".</div>`;
        return;
      }

      listEl.innerHTML = filtered.map((w) => {
        const badgeStyle = w.status === 'Hadir'
          ? 'bg-[#ECF0EB] text-[#4E5A4C]'
          : w.status === 'Masih Ragu'
            ? 'bg-[#F6F0E6] text-[#9A8155]'
            : 'bg-[#F1ECE4] text-[#5C5248]';
        const initials = (w.name || 'T').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
        const guestInfo = w.status === 'Hadir' && w.guests ? ` • ${w.guests} org` : '';
        return `
          <div class="rounded-2xl border border-[#E6DDD0] bg-white p-4 sm:p-5 shadow-sm">
            <div class="flex items-start gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ECF0EB] font-serif text-sm font-bold text-[#5F6B5D]">${escapeHtml(initials)}</div>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <h4 class="font-semibold text-sm text-[#2F2A24]">${escapeHtml(w.name)}</h4>
                    <span class="rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}">${escapeHtml(w.status)}${guestInfo}</span>
                  </div>
                  <span class="text-[11px] text-[#8A7F74]">${relativeTime(w.createdAt || Date.now())}</span>
                </div>
                <p class="mt-1.5 text-sm leading-relaxed text-[#5C5248]">${escapeHtml(w.message)}</p>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    async function initRealtimeRsvp() {
      const statusEl = document.getElementById('rsvp-sync-status');

      document.querySelectorAll('input[name="attendance"]').forEach((radio) => {
        radio.addEventListener('change', (e) => {
          document.getElementById('guest-count-wrapper').classList.toggle('hidden', e.target.value !== 'Hadir');
        });
      });

      document.querySelectorAll('.wish-filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentFilter = btn.dataset.filter;
          document.querySelectorAll('.wish-filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
          renderWishes();
        });
      });

      document.getElementById('rsvp-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('rsvp-name').value.trim();
        const message = document.getElementById('rsvp-message').value.trim();
        const status = document.querySelector('input[name="attendance"]:checked')?.value || 'Hadir';
        const guests = status === 'Hadir' ? Number(document.getElementById('rsvp-guests').value || 1) : 0;
        if (!name || !message) return;

        const btn = document.getElementById('rsvp-submit-btn');
        const txt = document.getElementById('rsvp-submit-text');
        btn.disabled = true;
        txt.textContent = 'Mengirim...';

        const payload = { name, status, guests, message, createdAt: Date.now() };
        try {
          if (firestoreCollectionRef && currentUser) {
            await addDoc(firestoreCollectionRef, payload);
          } else {
            allWishes.unshift({ id: 'local-' + Date.now(), ...payload });
            renderWishes();
          }
          document.getElementById('rsvp-message').value = '';
          showToast('Terima kasih! Ucapan & RSVP Anda terkirim.');
        } catch (err) {
          allWishes.unshift({ id: 'local-' + Date.now(), ...payload });
          renderWishes();
          showToast('Ucapan berhasil ditampilkan!');
        } finally {
          btn.disabled = false;
          txt.textContent = 'Kirim Ucapan & RSVP';
        }
      });

      if (typeof __firebase_config === 'undefined' || !__firebase_config) {
        statusEl.textContent = 'Mode pratinjau lokal aktif (ucapan tersimpan selama sesi ini).';
        renderWishes();
        return;
      }

      try {
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'wedding-Riski-Fadia';
        const app = initializeApp(JSON.parse(__firebase_config));
        const auth = getAuth(app);
        const db = getFirestore(app);

        const cred = typeof __initial_auth_token !== 'undefined' && __initial_auth_token
          ? await signInWithCustomToken(auth, __initial_auth_token)
          : await signInAnonymously(auth);
        currentUser = cred.user;

        if (!currentUser) {
          renderWishes();
          return;
        }

        firestoreCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'rsvp_wishes');
        onSnapshot(
          firestoreCollectionRef,
          (snap) => {
            const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            allWishes = rows.length ? rows : [...seedWishes];
            statusEl.textContent = 'Terhubung ke buku tamu realtime.';
            renderWishes();
          },
          () => {
            statusEl.textContent = 'Mode pratinjau lokal aktif.';
            renderWishes();
          }
        );
      } catch (err) {
        statusEl.textContent = 'Mode pratinjau lokal aktif.';
        renderWishes();
      }
    }

    // --- Navigasi & Animasi Gulir ---
    function initNavigationAndAnimations() {
      const cover = document.getElementById('cover-screen');
      const musicBtn = document.getElementById('music-toggle-btn');

      document.getElementById('open-invitation-btn').addEventListener('click', () => {
        cover.classList.add('cover-hidden');
        document.body.classList.remove('cover-locked');
        musicBtn.classList.add('visible');
        startMusic();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      document.getElementById('scroll-down-btn').addEventListener('click', () => {
        document.getElementById('doa').scrollIntoView({ behavior: 'smooth' });
      });

      document.getElementById('reopen-cover-btn').addEventListener('click', () => {
        cover.classList.remove('cover-hidden');
        document.body.classList.add('cover-locked');
      });

      document.getElementById('scroll-top-btn').addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      musicBtn.addEventListener('click', toggleMusic);

      const reveals = document.querySelectorAll('.reveal');
      if ('IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        }, { threshold: 0.12 });
        reveals.forEach((el) => obs.observe(el));
      } else {
        reveals.forEach((el) => el.classList.add('is-visible'));
      }
    }

    // Jalankan semua modul
    initGuestAndContent();
    initCountdownAndCalendar();
    initGallery();
    initDigitalEnvelope();
    initNavigationAndAnimations();
    initRealtimeRsvp();
