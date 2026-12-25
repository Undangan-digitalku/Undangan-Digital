 /* =====================================================================
       BAGIAN 3: JAVASCRIPT (KHUSUS ANIMASI & INTERAKSI RINGAN)
       ===================================================================== */
    (function () {
      document.body.classList.add('js-anim');

      const coverScreen = document.getElementById('cover-screen');
      const coverCard = document.getElementById('cover-card');
      const openBtn = document.getElementById('open-btn');
      const backBtn = document.getElementById('back-to-cover-btn');
      const bgMusic = document.getElementById('bg-music');
      const vinylBtn = document.getElementById('vinyl-btn');
      const toastEl = document.getElementById('toast');
      const guestNameEl = document.getElementById('guest-name');

      // 1. Nama tamu dari parameter URL ?to=Nama+Tamu
      const guestParam = new URLSearchParams(window.location.search).get('to');
      if (guestParam && guestNameEl) {
        guestNameEl.textContent = guestParam.trim();
      }

      // 2. Toast helper
      let toastTimer = null;
      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          toastEl.classList.remove('show');
        }, 2300);
      }

      // 3. Confetti bintang & hati ringan
      function launchBurst(x, y, count) {
        const canvas = document.getElementById('confetti-canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const glyphs = ['♥', '✦', '★', '♥'];
        const colors = ['#ff9ecb', '#c5ff4d', '#d3a9ff', '#8ae1ff', '#ffe56b'];
        const cx = typeof x === 'number' ? x : canvas.width / 2;
        const cy = typeof y === 'number' ? y : canvas.height / 2;
        const items = Array.from({ length: count || 38 }, function () {
          return {
            x: cx,
            y: cy,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.85) * 10,
            size: Math.random() * 12 + 12,
            glyph: glyphs[Math.floor(Math.random() * glyphs.length)],
            color: colors[Math.floor(Math.random() * colors.length)],
            rot: (Math.random() - 0.5) * 34
          };
        });

        let frame = 0;
        function render() {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          items.forEach(function (p) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.28;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - frame / 76);
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rot * Math.PI) / 180);
            ctx.font = 'bold ' + p.size + 'px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 2.8;
            ctx.strokeStyle = '#111111';
            ctx.strokeText(p.glyph, 0, 0);
            ctx.fillStyle = p.color;
            ctx.fillText(p.glyph, 0, 0);
            ctx.restore();
          });
          frame++;
          if (frame < 78) requestAnimationFrame(render);
          else ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        render();
      }

      // 4. IntersectionObserver & Fallback agar elemen tidak pernah stuck opacity 0
      const animEls = Array.from(document.querySelectorAll('[data-anim]'));
      let observer = null;

      function revealInViewFallback() {
        const vh = window.innerHeight || document.documentElement.clientHeight;
        animEls.forEach(function (el) {
          if (el.classList.contains('is-visible')) return;
          const rect = el.getBoundingClientRect();
          if (rect.top < vh - 12 && rect.bottom > 0) {
            el.classList.add('is-visible');
          }
        });
      }

      function setupObserver() {
        if (observer) observer.disconnect();
        if ('IntersectionObserver' in window) {
          observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
              }
            });
          }, { threshold: 0.06, rootMargin: '0px 0px -16px 0px' });
          animEls.forEach(function (el) { observer.observe(el); });
        } else {
          revealInViewFallback();
        }
      }

      function triggerHeroNow() {
        document.querySelectorAll('.hero-anim').forEach(function (el) {
          el.classList.remove('is-visible');
          void el.offsetWidth;
          el.classList.add('is-visible');
        });
      }

      setupObserver();
      window.addEventListener('scroll', revealInViewFallback, { passive: true });
      window.addEventListener('load', revealInViewFallback);

      // 5. Buka Sampul
      openBtn.addEventListener('click', function () {
        coverScreen.classList.add('is-hidden');
        document.body.classList.remove('cover-open');
        launchBurst(window.innerWidth / 2, window.innerHeight / 2, 46);

        setTimeout(function () {
          triggerHeroNow();
          revealInViewFallback();
        }, 160);

        if (bgMusic && bgMusic.paused) {
          bgMusic.play().then(function () {
            vinylBtn.classList.add('playing');
            vinylBtn.textContent = 'PAUSE';
          }).catch(function () {
            // Aman jika file audio/musik.mp3 belum ada
          });
        }
      });

      // 6. Kembali ke Sampul Awal (reset seluruh animasi)
      backBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        coverScreen.classList.remove('is-hidden');
        document.body.classList.add('cover-open');

        coverCard.classList.remove('play-anim');
        void coverCard.offsetWidth;
        coverCard.classList.add('play-anim');

        setTimeout(function () {
          animEls.forEach(function (el) { el.classList.remove('is-visible'); });
          setupObserver();
        }, 420);
      });

      // 7. Kontrol Musik Vinyl
      vinylBtn.addEventListener('click', function () {
        if (!bgMusic) return;
        if (bgMusic.paused) {
          bgMusic.play().then(function () {
            vinylBtn.classList.add('playing');
            vinylBtn.textContent = 'PAUSE';
          }).catch(function () {
            showToast('Tambahkan file audio/musik.mp3');
          });
        } else {
          bgMusic.pause();
          vinylBtn.classList.remove('playing');
          vinylBtn.textContent = 'PLAY';
        }
      });

      // 8. Countdown Timer
      const cdEl = document.getElementById('countdown');
      if (cdEl) {
        const target = new Date(cdEl.getAttribute('data-target')).getTime();
        const dEl = document.getElementById('cd-days');
        const hEl = document.getElementById('cd-hours');
        const mEl = document.getElementById('cd-mins');
        const sEl = document.getElementById('cd-secs');

        function tick() {
          const diff = Math.max(0, target - Date.now());
          dEl.textContent = String(Math.floor(diff / 86400000)).padStart(2, '0');
          hEl.textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, '0');
          mEl.textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, '0');
          sEl.textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
        }
        tick();
        setInterval(tick, 1000);
      }

      // 9. Lightbox Galeri
      const lightbox = document.getElementById('lightbox');
      const lbImg = document.getElementById('lightbox-img');
      const lbCap = document.getElementById('lightbox-cap');
      const lbClose = document.getElementById('lightbox-close');

      document.querySelectorAll('.gal-item').forEach(function (item) {
        item.addEventListener('click', function () {
          const img = item.querySelector('img');
          const cap = item.querySelector('figcaption');
          lbImg.src = img.src;
          lbImg.alt = img.alt;
          lbCap.textContent = cap ? cap.textContent : '';
          lightbox.classList.add('open');
        });
      });

      lbClose.addEventListener('click', function () { lightbox.classList.remove('open'); });
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) lightbox.classList.remove('open');
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') lightbox.classList.remove('open');
      });

      // 10. Tab Amplop Digital & Download QRIS
      const tabBtns = document.querySelectorAll('.tab-btn');
      const tabPanels = document.querySelectorAll('.tab-panel');
      tabBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          const key = btn.getAttribute('data-tab');
          tabBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
          tabPanels.forEach(function (p) {
            if (p.id === 'tab-' + key) {
              p.classList.remove('active');
              void p.offsetWidth;
              p.classList.add('active');
            } else {
              p.classList.remove('active');
            }
          });
        });
      });

      const qrisImg = document.getElementById('qris-img');
      const qrisDl = document.getElementById('qris-dl');
      if (qrisImg && qrisDl) {
        qrisDl.setAttribute('href', qrisImg.getAttribute('src'));
      }

      // 11. Salin Rekening / Alamat
      document.querySelectorAll('[data-copy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const text = btn.getAttribute('data-copy');
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand('copy');
            showToast('Berhasil disalin! ✦');
          } catch (err) {
            showToast(text);
          }
          document.body.removeChild(ta);
        });
      });

      // 12. Form RSVP + Tambah Komentar ke Card Scrollable + Update Badge Jumlah
      const form = document.getElementById('rsvp-form');
      const commentsList = document.getElementById('comments-list');
      const commentsCount = document.getElementById('comments-count');

      function updateCommentCount() {
        const total = commentsList.querySelectorAll('.comment-item').length;
        commentsCount.textContent = total + ' Ucapan';
      }
      updateCommentCount();

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const name = document.getElementById('rsvp-name').value.trim();
        const msg = document.getElementById('rsvp-msg').value.trim();
        const checked = form.querySelector('input[name="status"]:checked');
        const status = checked ? checked.value : 'Hadir';
        if (!name || !msg) return;

        const article = document.createElement('article');
        article.className = 'comment-item is-new';

        const head = document.createElement('div');
        head.className = 'comment-head';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'comment-name';
        nameSpan.textContent = name;

        const badgeSpan = document.createElement('span');
        badgeSpan.className = status === 'Hadir'
          ? 'comment-badge'
          : (status === 'Ragu-ragu' ? 'comment-badge maybe' : 'comment-badge no');
        badgeSpan.textContent = status.toUpperCase();

        const p = document.createElement('p');
        p.className = 'comment-msg';
        p.textContent = msg;

        head.appendChild(nameSpan);
        head.appendChild(badgeSpan);
        article.appendChild(head);
        article.appendChild(p);

        commentsList.prepend(article);
        commentsList.scrollTop = 0;
        updateCommentCount();

        form.reset();
        const rect = form.getBoundingClientRect();
        launchBurst(rect.left + rect.width / 2, rect.bottom - 18, 24);
        showToast('Terima kasih atas ucapannya! ♥');
      });
    })();
