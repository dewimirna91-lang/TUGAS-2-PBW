const { createApp } = Vue;
createApp({
    // Bagian 'data' berisi variabel reaktif yang mengelola aplikasi
    data() {
        const d = window.dataBahanAjar || {};
        const tracking = d.tracking || {};
        // Mengubah objek tracking menjadi array
        const list = Object.keys(tracking).map(no => ({ no, ...tracking[no] }));
        return {
            doQuery: '',
            statusFilter: '',
            hasil: null,
            semuaDO: list
        }
    },
    // Computed properti adalah nilai yang dihitung secara dinamis berdasarkan data
    computed: {
        validNoDO() { return /^DO\d{4}(-\d{4})?$/.test(this.doQuery); },
        daftarDO_terFilter() { return !this.statusFilter ? this.semuaDO : this.semuaDO.filter(d => d.status === this.statusFilter); }
    },
    methods: {
        statusClass(s) {
            if (/pending|dalam perjalanan/i.test(s)) return 'chip-red';
            if (/dikirim/i.test(s)) return 'chip-blue';
            if (/selesai/i.test(s)) return 'chip-green';
            return '';
        },
        // Fungsi bantuan untuk menentukan apakah DO harus ditampilkan berdasarkan filter status
        tampilSesuaiFilter(d) { return !this.statusFilter || d.status === this.statusFilter; },
        // Logika utama pencarian: mencari DO berdasarkan nomor input
        cariDO() {
            const key = this.doQuery;
            const found = this.semuaDO.find(d => d.no === key);
            if (!found) {
                alert('DO tidak ditemukan');
                this.hasil = null;
            } else {
                this.hasil = found;
            }
        },
        // Mengatur ulang semua input form dan hasil pencarian ke kondisi awal
        resetForm() { this.doQuery = ''; this.statusFilter = ''; this.hasil = null; },
        // Fungsi untuk memilih DO dari daftar
        pilihDO(no) {
            this.doQuery = no;
            this.cariDO();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    },
    // Watcher mengamati perubahan pada properti data tertentu 
    watch: {
        statusFilter() { if (this.hasil && this.statusFilter && this.hasil.status !== this.statusFilter) { this.hasil = null; } }
    }
}).mount('#app');
