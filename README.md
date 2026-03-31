# Resize Foto Otomatis

App web sederhana untuk resize foto dengan aturan:

- Jika foto `portrait` (`height > width`) -> tinggi jadi `1200px`
- Jika foto `landscape` atau `square` -> lebar jadi `1200px`
- Aspect ratio tetap dipertahankan

## Cara pakai

1. Double click `START.bat` (paling mudah), atau buka `index.html` langsung di browser.
2. Pilih satu atau beberapa foto.
3. (Opsional) Isi **Nama dasar**. Contoh: `megatron`.
4. Klik **Proses Foto**.
5. Download hasil per foto dari kartu hasil, atau klik **Download Semua (ZIP)** untuk unduh sekaligus.

## Catatan

- Fitur ZIP memakai `JSZip` dari CDN, jadi saat membuka app pastikan koneksi internet aktif.
- Jika nama dasar diisi, nama output jadi `nama-####` (4 digit random unik per batch).
