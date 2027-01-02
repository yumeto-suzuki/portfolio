/**
 * ポートフォリオ掲載データ
 * 作品・実績・プロフィール・SNSリンクはすべてこのファイルで管理できます。
 */
window.PORTFOLIO_DATA = {
  artist: {
    nameEn: "YUMETO SUZUKI",
    nameJa: "鈴木 夢士",
    heroImages: [
      "assets/images/home-hero.jpg?v=3",
      "assets/images/home-hero-2.jpg?v=3",
      "assets/images/home-hero-3.jpg"
    ],
    heroIntervalMs: 5000,
    heroPanIntervalMs: 12000,
    copyright: "© 2027 Yumeto Suzuki",
    sns: [
      { label: "Instagram", handle: "@muppimupi", url: "https://www.instagram.com/muppimupi/" }
    ]
  },

  series: [
    { id: "aura", title: "Aura", direction: 1, speed: 0.24, autoSpeed: 4.0 },
    { id: "enable-expand", title: "Enable Expand", direction: -1, speed: 0.28, autoSpeed: 5.5 },
    { id: "stream", title: "Stream", direction: 1, speed: 0.24, autoSpeed: 4.5 },
    { id: "breathless-moment", title: "息を呑む刹那", direction: -1, speed: 0.26, autoSpeed: 5.0 }
  ],

  works: [
    // Series 1: Aura (23 works)
    { id: "aura-00", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW1895.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-01", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6297.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-02", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6306.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-03", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6311.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-04", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6319.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-05", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6320.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-06", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6322.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "aura-07", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6323.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-08", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6324.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-09", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6380.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-10", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6404.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-11", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6429.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-12", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6431.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-13", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6433.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-14", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6434.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-15", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6435.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "aura-16", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6438.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-17", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6441.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-18", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6442.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "aura-19", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6444.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-20", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6448.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-21", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6449.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "aura-22", seriesId: "aura", title: "Aura", year: "", src: "assets/images/aura/_RAW6451.jpg", aspect: "portrait", w: 1365, h: 2048 },

    // Series 2: Enable Expand (20 works)
    { id: "ee-01", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261024_072731360.MP.jpg", aspect: "landscape", w: 2048, h: 1536 },
    { id: "ee-02", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261024_072739441.jpg", aspect: "landscape", w: 2048, h: 1536 },
    { id: "ee-03", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261024_072915445.jpg", aspect: "portrait", w: 1536, h: 2048 },
    { id: "ee-04", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_044345634.jpg", aspect: "landscape", w: 2048, h: 1839 },
    { id: "ee-05", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_061553307.jpg", aspect: "landscape", w: 2048, h: 1405 },
    { id: "ee-06", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_062653958.jpg", aspect: "landscape", w: 2048, h: 1010 },
    { id: "ee-07", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_063050510.jpg", aspect: "portrait", w: 1686, h: 2048 },
    { id: "ee-08", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_063843597.jpg", aspect: "portrait", w: 1800, h: 2048 },
    { id: "ee-09", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_065827658.jpg", aspect: "landscape", w: 2048, h: 922 },
    { id: "ee-10", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_070101099.jpg", aspect: "portrait", w: 1849, h: 2048 },
    { id: "ee-11", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_070516627-copy.jpg", aspect: "landscape", w: 2048, h: 1169 },
    { id: "ee-12", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_073418470.jpg", aspect: "landscape", w: 2048, h: 1057 },
    { id: "ee-13", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_073556362.jpg", aspect: "landscape", w: 2048, h: 1689 },
    { id: "ee-14", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_074236502.jpg", aspect: "landscape", w: 2048, h: 1066 },
    { id: "ee-15", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_074404435.jpg", aspect: "landscape", w: 2048, h: 1540 },
    { id: "ee-16", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/PXL_20261029_075754255.jpg", aspect: "portrait", w: 1061, h: 2048 },
    { id: "ee-17", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/_RAW3249.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "ee-18", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/_RAW3250.jpg", aspect: "landscape", w: 2048, h: 1638 },
    { id: "ee-19", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/_RAW5517.jpg", aspect: "landscape", w: 3600, h: 1151 },
    { id: "ee-20", seriesId: "enable-expand", title: "Enable Expand", year: "", src: "assets/images/enable-expand/_RAW5526.jpg", aspect: "landscape", w: 3600, h: 872 },

    // Series 3: Stream (41 works)
    { id: "st-01", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9282.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-02", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9284.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-03", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9287.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-04", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9288.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-05", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9290.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-06", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9292.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-07", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9294.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-08", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9296.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-09", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9297.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-10", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9298.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-11", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9299.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-12", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9300.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-13", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9304.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-14", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9309.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-15", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9312.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-16", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9313.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-17", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9314.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-18", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9318.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-19", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9323.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-20", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9325.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "st-21", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9326.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-22", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9327.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "st-23", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9329.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-24", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9330.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-25", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9332.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-26", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9335.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-27", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9337.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "st-28", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9345.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-29", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9347.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-30", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9348.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-31", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9349.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "st-32", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9352.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-33", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9353.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-34", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9356.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-35", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9365.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-36", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9368.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "st-37", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9371.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-38", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9373.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-39", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9378.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-40", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9393.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "st-41", seriesId: "stream", title: "Stream", year: "", src: "assets/images/stream/_RAW9413.jpg", aspect: "landscape", w: 2048, h: 1365 },

    // Series 4: 息を呑む刹那 (4 works)
    { id: "bm-01", seriesId: "breathless-moment", title: "息を呑む刹那", year: "", src: "assets/images/breathless-moment/iti.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "bm-02", seriesId: "breathless-moment", title: "息を呑む刹那", year: "", src: "assets/images/breathless-moment/ni.jpg", aspect: "landscape", w: 2048, h: 1365 },
    { id: "bm-03", seriesId: "breathless-moment", title: "息を呑む刹那", year: "", src: "assets/images/breathless-moment/san.jpg", aspect: "portrait", w: 1365, h: 2048 },
    { id: "bm-04", seriesId: "breathless-moment", title: "息を呑む刹那", year: "", src: "assets/images/breathless-moment/yon.jpg", aspect: "portrait", w: 1365, h: 2048 }
  ],

  archive: {
    soloExhibitions: [],
    groupExhibitions: [],
    awards: [
      { year: "2025", title: "2025JPS展", detail: "18歳以下部門 最優秀賞 受賞" }
    ],
    publications: []
  },

  profile: {
    bioJa: [
      "2007年茨城県生まれ。東京を拠点に活動。<br>日本大学芸術学部写真学科在籍。",
      "AI技術やデジタルカメラを利用した、コンセプチュアルアートを制作している。"
    ],
    bioEn: [
      "Born in Ibaraki, Japan in 2007. Based in Tokyo.<br>Currently studying Photography at Nihon University College of Art.",
      "Creates conceptual art utilizing AI technology and digital cameras."
    ],
    education: [
      { year: "在籍中", text: "日本大学芸術学部 写真学科" }
    ]
  }
};
