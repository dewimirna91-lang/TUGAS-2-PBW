// stok-app.js

// Menginisialisasi aplikasi Vue dari library yang dimuat di HTML
const { createApp } = Vue;
createApp({
    // Bagian 'data' berisi variabel yang akan digunakan dan dilacak oleh Vue
    data() {
        const d = window.dataBahanAjar || {};
        const stok = Array.isArray(d.stok) ? d.stok : [];
        // Memproses data awal dari sumber eksternal (dataBahanAjar.js)
        const mapped = stok.map(x => ({
            kode: x.kode,
            judul: x.judul,
            kategori: x.kategori,
            upbjj: x.upbjj,
            lokasi: x.lokasiRak,
            harga: Number(x.harga) || 0,
            stok: Number(x.qty) || 0,
            safety: Number(x.safety) || 0,
            catatanHTML: x.catatanHTML || '',
            requestQty: 0 // Jumlah permintaan awal untuk item ini
        }));
        return {
            subTitle: 'Filter berdasarkan UPBJJ/kategori; ringkasan pemesanan dan validasi qty vs stok.',
            items: mapped, // Daftar lengkap item stok
            searchQuery: localStorage.getItem('sitta.search') || '', // Input pencarian
            selectedUPBJJ: localStorage.getItem('sitta.upbjj') || '', // Filter UPBJJ yang dipilih
            selectedKategori: localStorage.getItem('sitta.kategori') || '', // Filter kategori yang dipilih
            ringkasan: JSON.parse(localStorage.getItem('sitta.ringkasan') || '[]'), // Item dalam keranjang/ringkasan pemesanan
            form: { nama: '', unit: '', tujuan: '', pengiriman: '', catatan: '' }, // Data formulir pemesanan
            previewHTML: '', // HTML untuk pratinjau cetak
            upbjjList: d.upbjjList || [], // Daftar pilihan UPBJJ
            kategoriList: d.kategoriList || [], // Daftar pilihan kategori
            pengirimanList: d.pengirimanList || [] // Daftar pilihan metode pengiriman
        }
    },
    // Computed properties adalah nilai yang dihitung secara dinamis berdasarkan 'data'
    computed: {
        // Logika untuk memfilter 'items' berdasarkan input pencarian dan filter dropdown
        filteredItems() {
            const q = this.searchQuery.toLowerCase();
            return this.items.filter(i => {
                const cocokQ = !q || [i.kode, i.judul, i.kategori, i.upbjj, i.lokasi].some(s => String(s).toLowerCase().includes(q));
                const cocokUPBJJ = !this.selectedUPBJJ || i.upbjj === this.selectedUPBJJ;
                const cocokKategori = !this.selectedKategori || i.kategori === this.selectedKategori;
                return cocokQ && cocokUPBJJ && cocokKategori;
            });
        },
        lowStockCount() { return this.items.filter(i => i.stok > 0 && i.stok <= i.safety).length; },
        totalQty() { return this.ringkasan.reduce((a, b) => a + (Number(b.requestQty) || 0), 0); },
        totalBiaya() { return this.ringkasan.reduce((a, b) => a + (Number(b.requestQty || 0) * Number(b.harga || 0)), 0); },
        formValid() { return this.ringkasan.length > 0 && this.form.nama && this.form.unit && this.form.tujuan; }
    },
    // Methods berisi fungsi-fungsi yang dipicu oleh interaksi pengguna atau logika aplikasi
    methods: {
        // Membersihkan HTML mentah untuk keamanan (menghilangkan script berbahaya)
        safeHTML(raw) {
            const allowed = /<(\/)?(i|em|strong|u|br)>/gi;
            return String(raw || '').replace(/<[^>]+>/g, m => allowed.test(m) ? m : '');
        },
        // Memeriksa apakah kuantitas permintaan valid
        bolehTambah(ba) { return Number(ba.requestQty) > 0 && Number(ba.requestQty) <= Number(ba.stok); },
        // Menambahkan item ke ringkasan pemesanan
        tambahKeRingkasan(ba) {
            if (!this.bolehTambah(ba)) return;
            const exist = this.ringkasan.find(r => r.kode === ba.kode);
            if (exist) {
                exist.requestQty = Math.min(Number(exist.requestQty) + Number(ba.requestQty), ba.stok);
            } else {
                this.ringkasan.push({ ...ba, requestQty: Number(ba.requestQty) });
            }
            ba.requestQty = 0; this.persist(); this.buatPreviewHTML();
        },

        // --- Logika Status Stok (Digunakan di HTML dan CSS) ---
        // Menentukan kelas CSS berdasarkan stok vs safety stock
        getStatusClass(item) {
            if (item.stok === 0) {
                return 'status-habis'; // Merah
            } else if (item.stok <= item.safety) {
                return 'status-menipis'; // Oranye
            } else {
                return 'status-aman'; // Hijau
            }
        },
        // Menentukan teks status ("Habis", "Menipis", "Aman")
        getStatusText(item) {
            if (item.stok === 0) {
                return 'Habis';
            } else if (item.stok <= item.safety) {
                return 'Menipis';
            } else {
                return 'Aman';
            }
        },
        // ------------------------------------------------

        // FUNGSI UNTUK TOMBOL AKSI (+/-) di tabel
        ubahStok(ba, jumlah) {
            const item = this.items.find(item => item.kode === ba.kode);
            if (item) {
                const newStok = item.stok + jumlah;
                item.stok = Math.max(0, newStok); // Memastikan stok tidak kurang dari nol
                console.log(`Stok untuk ${ba.kode} diperbarui menjadi: ${item.stok}`);
                // Jika item ada di ringkasan, perbarui stoknya juga
                const itemInRingkasan = this.ringkasan.find(r => r.kode === ba.kode);
                if (itemInRingkasan) {
                    itemInRingkasan.stok = item.stok;
                    this.normalkanQty(itemInRingkasan); // Sesuaikan Qty jika melebihi stok baru
                }
            }
        },
        // Menghapus item dari ringkasan
        hapusDariRingkasan(r) {
            this.ringkasan = this.ringkasan.filter(x => x.kode !== r.kode);
            this.persist(); this.buatPreviewHTML();
        },
        // Memastikan qty permintaan tidak negatif atau melebihi stok
        normalkanQty(r) {
            if (r.requestQty < 0) r.requestQty = 0;
            if (r.requestQty > r.stok) r.requestQty = r.stok;
            this.persist(); this.buatPreviewHTML();
        },
        // Menangani pengiriman formulir pemesanan (saat tombol kirim diklik)
        kirimPemesanan() {
            if (!this.formValid) return alert('Lengkapi formulir');
            const nomor = 'TEMP-' + Date.now();
            alert(`Pemesanan terkirim! No.Sementara: ${nomor}\nTotal Qty: ${this.totalQty}\nPerkiraan Biaya: Rp${this.totalBiaya.toLocaleString('id-ID')}`);
            this.ringkasan = []; this.form = { nama: '', unit: '', tujuan: '', pengiriman: '', catatan: '' };
            this.previewHTML = ''; localStorage.removeItem('sitta.ringkasan');
        },
        // Membuka jendela baru untuk mencetak ringkasan
        cetakHTML() {
            const w = window.open('', '_blank');
            w.document.write('<html><head><title>Ringkasan Pemesanan</title></head><body>');
            w.document.write(this.previewHTML || '<p>Tidak Ada Konten.</p>');
            w.document.close(); w.focus();
        },
        // Membuat string HTML untuk preview/cetak
        buatPreviewHTML() {
            const rows = this.ringkasan.map(r => `<tr><td>${r.kode}</td><td>${r.judul}</td><td align="right">${r.requestQty}</td><td align="right">Rp${(r.requestQty * r.harga).toLocaleString('id-ID')}</td></tr>`).join('');
            this.previewHTML = `
                <h3 style="margin:0 0 8px">Ringkasan Pemesanan</h3>
                <table border="1" cellspacing="0" cellpadding="6" width="100%">
                <tr><th>Kode</th><th>Judul</th><th>Qty</th><th>Subtotal</th></tr>
                ${rows}
                <tr><td colspan="3" align="right"><strong>Total</strong></td><td align="right"><strong>Rp${this.totalBiaya.toLocaleString('id-ID')}</strong></td></tr> 
                </table>`;
        },
        // Menyimpan data ringkasan ke LocalStorage browser
        persist() { localStorage.setItem('sitta.ringkasan', JSON.stringify(this.ringkasan)); }
    },
    // Mounted dipanggil setelah instance Vue dipasang ke elemen DOM
    mounted() {
        if (this.ringkasan.length) this.buatPreviewHTML();
    },
    // Watcher mengamati perubahan pada properti data tertentu dan menjalankan fungsi
    watch: {
        searchQuery(q) { localStorage.setItem('sitta.search', q); },
        selectedUPBJJ(v) { localStorage.setItem('sitta.upbjj', v); },
        selectedKategori(v) { localStorage.setItem('sitta.kategori', v); }
    }
}).mount('#app'); // Memasang aplikasi Vue ke elemen dengan id "app"
