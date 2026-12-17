
// ========================================
// CINEGO - FILM VE DİZİ KEŞİF UYGULAMASI
// ========================================

// API ADRESLERİ
const TVMAZE_API = "https://api.tvmaze.com/shows?page=0";
const GHIBLI_API = "https://ghibliapi.vercel.app/films";

// LOCAL STORAGE
const FAVORITES_KEY = "cinego-favorites";
const CONTENT_CACHE_KEY = "cinego-content";

// UYGULAMA VERİLERİ
let allContents = [];
let favorites = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
let currentView = "discover";

// HTML ELEMENTLERİ
const contentContainer = document.getElementById("contentContainer");
const searchInput = document.getElementById("searchInput");
const typeFilter = document.getElementById("typeFilter");
const sortFilter = document.getElementById("sortFilter");
const sectionTitle = document.getElementById("sectionTitle");
const resultCount = document.getElementById("resultCount");
const favoriteCount = document.getElementById("favoriteCount");

const discoverBtn = document.getElementById("discoverBtn");
const favoritesBtn = document.getElementById("favoritesBtn");

// ========================================
// 1. API VERİLERİNİ ÇEKME
// ========================================

async function fetchContents() {
    contentContainer.innerHTML = `
        <div class="col-12 text-center py-5">
            <div class="spinner-border" role="status"></div>
            <p class="mt-3">Film ve diziler yükleniyor...</p>
        </div>
    `;

    const results = await Promise.allSettled([
        fetch(TVMAZE_API).then(async response => {
            if (!response.ok) {
                throw new Error(`TVMaze HTTP ${response.status}`);
            }
            return response.json();
        }),

        fetch(GHIBLI_API).then(async response => {
            if (!response.ok) {
                throw new Error(`Ghibli HTTP ${response.status}`);
            }
            return response.json();
        })
    ]);

    let shows = [];
    let films = [];
    let errors = [];

    // TVMAZE VERİLERİ
    if (results[0].status === "fulfilled") {
        shows = results[0].value.map(show => ({
            id: `tv-${show.id}`,
            title: show.name || "İsimsiz dizi",
            kind: "dizi",
            year: show.premiered
                ? Number(show.premiered.substring(0, 4))
                : null,
            genre: show.genres || [],
            description: cleanDescription(show.summary),
            image: show.image?.original || show.image?.medium || "",
            source: "TVMaze",
            sourceUrl: show.url || ""
        }));
    } else {
        errors.push("TVMaze dizileri yüklenemedi.");
        console.error(results[0].reason);
    }

    // STUDIO GHIBLI VERİLERİ
    if (results[1].status === "fulfilled") {
        films = results[1].value.map(film => ({
            id: `film-${film.id}`,
            title: film.title || "İsimsiz film",
            kind: "film",
            year: film.release_date
                ? Number(film.release_date)
                : null,
            genre: ["Animasyon"],
            description: film.description || "Açıklama bulunmuyor.",
            image: film.image || "",
            source: "Studio Ghibli",
            sourceUrl: film.url || ""
        }));
    } else {
        errors.push("Studio Ghibli filmleri yüklenemedi.");
        console.error(results[1].reason);
    }

    // ORTAK VERİ MODELİ
    allContents = [...shows, ...films];

    // İNTERNET VARSA VERİLERİ SAKLA
    if (allContents.length > 0) {
        localStorage.setItem(
            CONTENT_CACHE_KEY,
            JSON.stringify(allContents)
        );

        renderContents();
    } else {
        // İKİ API DE ÇALIŞMAZSA ÖNCEKİ VERİLERİ KULLAN
        const savedContents = localStorage.getItem(CONTENT_CACHE_KEY);

        if (savedContents) {
            allContents = JSON.parse(savedContents);
            renderContents();

            resultCount.textContent = "Kaydedilmiş katalog gösteriliyor.";
        } else {
            contentContainer.innerHTML = `
                <div class="col-12 text-center py-5">
                    <h4>İçerikler yüklenemedi.</h4>
                    <p>İnternet bağlantını kontrol edip tekrar dene.</p>
                    <button class="btn btn-warning" id="retryBtn">
                        Tekrar Dene
                    </button>
                </div>
            `;

            document.getElementById("retryBtn")
                .addEventListener("click", fetchContents);
        }
    }

    if (errors.length > 0 && allContents.length > 0) {
        console.warn(errors.join(" "));
    }
}


// ========================================
// 2. AÇIKLAMADAKİ HTML ETİKETLERİNİ TEMİZLE
// ========================================

function cleanDescription(description) {
    if (!description) {
        return "Açıklama bulunmuyor.";
    }

    const temporaryElement = document.createElement("div");
    temporaryElement.innerHTML = description;

    return temporaryElement.textContent.trim();
}


// ========================================
// 3. İÇERİK KARTLARINI OLUŞTUR
// ========================================

function renderContents() {
    let filteredContents = [...allContents];

    // FAVORİLER SAYFASI
    if (currentView === "favorites") {
        filteredContents = filteredContents.filter(content =>
            favorites.includes(content.id)
        );
    }

    // ARAMA
    const searchText = searchInput.value.toLocaleLowerCase("tr-TR");

    if (searchText) {
        filteredContents = filteredContents.filter(content =>
            content.title.toLocaleLowerCase("tr-TR").includes(searchText)
        );
    }

    // FİLM / DİZİ FİLTRESİ
    const selectedType = typeFilter.value;

    if (selectedType !== "all") {
        filteredContents = filteredContents.filter(content =>
            content.kind === selectedType
        );
    }

    // SIRALAMA
    const sortValue = sortFilter.value;

    if (sortValue === "az") {
        filteredContents.sort((a, b) =>
            a.title.localeCompare(b.title, "tr")
        );
    } else if (sortValue === "za") {
        filteredContents.sort((a, b) =>
            b.title.localeCompare(a.title, "tr")
        );
    } else if (sortValue === "newest") {
        filteredContents.sort((a, b) =>
            (b.year || 0) - (a.year || 0)
        );
    } else if (sortValue === "oldest") {
        filteredContents.sort((a, b) =>
            (a.year || 9999) - (b.year || 9999)
        );
    }

    // SONUÇ SAYISI
    resultCount.textContent =
        `${filteredContents.length} içerik bulundu`;

    // SONUÇ YOKSA
    if (filteredContents.length === 0) {
        contentContainer.innerHTML = `
            <div class="col-12 text-center py-5">
                <h4>İçerik bulunamadı.</h4>
                <p>Arama veya filtre seçeneklerini değiştirebilirsin.</p>
            </div>
        `;

        updateFavoriteCount();
        return;
    }

    // KARTLARI OLUŞTUR
    contentContainer.innerHTML = filteredContents.map(content => {
        const isFavorite = favorites.includes(content.id);

        return `
            <div class="col-6 col-md-4 col-lg-3">
                <article class="movie-card">

                    <img
                        src="${escapeHTML(content.image || "")}"
                        alt="${escapeHTML(content.title)} afişi"
                        class="movie-poster"
                        loading="lazy"
                        onerror="this.style.display='none'"
                    >

                    <div class="movie-card-body">

                        <span class="movie-type">
                            ${content.kind === "film" ? "Film" : "Dizi"}
                        </span>

                        <h3>${escapeHTML(content.title)}</h3>

                        <p class="movie-info">
                            ${content.year || "Yıl bilinmiyor"}
                            ·
                            ${escapeHTML(content.genre.slice(0, 2).join(", ") || "Tür belirtilmemiş")}
                        </p>

                        <div class="movie-actions">

                            <button
                                class="detail-btn"
                                data-action="detail"
                                data-id="${escapeHTML(content.id)}"
                            >
                                Detay
                            </button>

                            <button
                                class="favorite-btn"
                                data-action="favorite"
                                data-id="${escapeHTML(content.id)}"
                                aria-label="Favorilere ekle veya çıkar"
                            >
                                ${isFavorite ? "♥" : "♡"}
                            </button>

                        </div>

                    </div>
                </article>
            </div>
        `;
    }).join("");

    updateFavoriteCount();
}


// ========================================
// 4. HTML GÜVENLİĞİ
// ========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


// ========================================
// 5. FAVORİ İŞLEMLERİ
// ========================================

function toggleFavorite(id) {
    if (favorites.includes(id)) {
        favorites = favorites.filter(item => item !== id);
    } else {
        favorites.push(id);
    }

    localStorage.setItem(
        FAVORITES_KEY,
        JSON.stringify(favorites)
    );

    renderContents();
}


// FAVORİ SAYISINI GÜNCELLE
function updateFavoriteCount() {
    favoriteCount.textContent = favorites.length;
}


// ========================================
// 6. İÇERİK DETAYI
// ========================================

function showDetail(id) {
    const content = allContents.find(item => item.id === id);

    if (!content) return;

    const modalTitle = document.getElementById("detailModalTitle");
    const modalBody = document.getElementById("detailModalBody");

    modalTitle.textContent = content.title;

    modalBody.innerHTML = `
        <div class="row g-4">

            <div class="col-md-5">
                ${content.image ? `
                    <img
                        src="${escapeHTML(content.image)}"
                        alt="${escapeHTML(content.title)} afişi"
                        class="img-fluid rounded"
                    >
                ` : ""}
            </div>

            <div class="col-md-7">

                <span class="movie-type">
                    ${content.kind === "film" ? "Film" : "Dizi"}
                </span>

                <h3>${escapeHTML(content.title)}</h3>

                <p>
                    <strong>Yıl:</strong>
                    ${content.year || "Bilinmiyor"}
                </p>

                <p>
                    <strong>Tür:</strong>
                    ${escapeHTML(content.genre.join(", ") || "Belirtilmemiş")}
                </p>

                <p>
                    ${escapeHTML(content.description)}
                </p>

                <p class="small">
                    Veri kaynağı: ${escapeHTML(content.source)}
                </p>

                ${content.sourceUrl ? `
                    <a
                        href="${escapeHTML(content.sourceUrl)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-warning"
                    >
                        Kaynağı Gör
                    </a>
                ` : ""}

            </div>

        </div>
    `;

    const detailModal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("detailModal")
    );

    detailModal.show();
}


// ========================================
// 7. KART BUTONLARINI YÖNET
// ========================================

contentContainer.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    if (action === "favorite") {
        toggleFavorite(id);
    }

    if (action === "detail") {
        showDetail(id);
    }
});


// ========================================
// 8. ARAMA VE FİLTRE OLAYLARI
// ========================================

searchInput.addEventListener("input", renderContents);

typeFilter.addEventListener("change", renderContents);

sortFilter.addEventListener("change", renderContents);


// ========================================
// 9. KEŞFET VE FAVORİLER MENÜSÜ
// ========================================

discoverBtn.addEventListener("click", () => {
    currentView = "discover";

    sectionTitle.textContent = "Keşfet";

    discoverBtn.classList.add("active");
    favoritesBtn.classList.remove("active");

    renderContents();
});

favoritesBtn.addEventListener("click", () => {
    currentView = "favorites";

    sectionTitle.textContent = "Favorilerim";

    favoritesBtn.classList.add("active");
    discoverBtn.classList.remove("active");

    renderContents();
});


// ========================================
// 10. UYGULAMAYI BAŞLAT
// ========================================

updateFavoriteCount();
fetchContents();


// Service Worker kaydı
if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("./sw.js");

      console.log("CineGo Service Worker başarıyla kaydedildi:", registration.scope);
    } catch (error) {
      console.error("Service Worker kaydedilemedi:", error);
    }
  });
}
