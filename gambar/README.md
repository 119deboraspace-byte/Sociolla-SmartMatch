# Folder gambar produk

Simpan gambar produk di sini (folder root `gambar/`, bukan `public/gambar/`).

Nama file mengikuti kolom `file_gambar` di `data/makeup_9_brand.csv` / `data/products.csv`:

```
gambar/<merek>-<nama-produk>.jpg
```

Aturan nama: huruf kecil, kata dipisah tanda hubung, ekstensi `.jpg`, tanpa tanda kurung/tanda baca.
Contoh: `Laneige` + `Neo Cushion The Glow` → `gambar/laneige-neo-cushion-the-glow.jpg`.

Selama file belum ada, route `/gambar/[filename]` otomatis menampilkan placeholder
("Gambar belum tersedia"). Tidak perlu build ulang setelah menambahkan gambar;
cukup muat ulang halaman.
