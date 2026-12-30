export type UserRole = 'admin' | 'penjual' | 'pembeli';

export type StoreVerificationStatus = 'pending' | 'approved';

export type OrderStatus = 'menunggu' | 'pending' | 'diproses' | 'dikirim' | 'selesai' | 'batal';

export interface Category {
  id: string;
  nama: string;
  emoji: string | null;
  urutan: number | null;
}

export interface Profile {
  id: string;
  nama: string | null;
  nomor_wa: string | null;
  role: UserRole;
  kecamatan: string | null;
  alamat: string | null;
  alamat_detail?: string | null;
  patokan?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  created_at: string | null;
}

export interface Store {
  id: string;
  owner_id: string;
  nama_toko: string;
  deskripsi: string | null;
  kecamatan: string | null;
  alamat: string | null;
  nomor_wa: string | null;
  logo_url: string | null;
  jam_buka: string | null;
  jam_tutup: string | null;
  bisa_cod: boolean;
  bisa_antar_lokal: boolean;
  status: string | null;
  rating: number | null;
  created_at: string | null;
  verification_status: StoreVerificationStatus;
  latitude?: number | null;
  longitude?: number | null;
}

export interface Product {
  id: string;
  store_id: string;
  category_id: string | null;
  nama: string;
  deskripsi: string | null;
  harga: number;
  harga_coret: number | null;
  stok: number;
  emoji: string | null;
  foto_url: string | null;
  image_url: string | null;
  varian: unknown;
  terjual: number | null;
  rating: number | null;
  aktif: boolean;
  created_at: string | null;
  categories?: Pick<Category, 'id' | 'nama' | 'emoji'> | null;
  stores?: Pick<
    Store,
    | 'id'
    | 'nama_toko'
    | 'kecamatan'
    | 'alamat'
    | 'nomor_wa'
    | 'bisa_cod'
    | 'bisa_antar_lokal'
    | 'status'
    | 'verification_status'
  > | null;
}

export interface Order {
  id: string;
  buyer_id: string;
  store_id: string;
  nama_penerima: string;
  nomor_wa: string;
  alamat: string;
  kecamatan: string;
  metode_kirim: string;
  ongkir: number;
  metode_bayar: string;
  subtotal: number;
  diskon: number;
  total: number;
  status: OrderStatus;
  catatan: string | null;
  created_at: string;
  latitude?: number | null;
  longitude?: number | null;
  commission_rate?: number | null;
  commission_amount?: number | null;
  commission_status?: string | null;
  stores?: Pick<Store, 'id' | 'nama_toko' | 'kecamatan'> | null;
  profiles?: Pick<Profile, 'id' | 'nama' | 'nomor_wa' | 'kecamatan' | 'alamat'> | null;
  order_items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  nama_produk: string;
  varian: string | null;
  harga: number;
  jumlah: number;
  products?: Pick<Product, 'id' | 'nama' | 'foto_url' | 'image_url' | 'emoji'> | null;
}

export interface Review {
  id: string;
  product_id: string;
  buyer_id: string | null;
  order_id: string | null;
  bintang: number;
  komentar: string | null;
  created_at: string;
}

export interface CartItem {
  product: Product;
  qty: number;
  varian?: string;
}
