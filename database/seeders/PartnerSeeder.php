<?php

namespace Database\Seeders;

use App\Models\MasterData\Partner;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PartnerSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $counter = DB::table('partner_code_counters')->where('id', 1)->lockForUpdate()->firstOrFail();

            foreach ($this->partners() as $attributes) {
                if (Partner::where('code', $attributes['code'])->orWhere('name', $attributes['name'])->exists()) {
                    continue;
                }

                $attributes['contact_name'] = $attributes['contact_name'] ?: $attributes['name'];
                Partner::create([...$attributes, 'is_active' => true]);
            }

            $lastNumber = max(43, (int) $counter->last_number);
            foreach (Partner::where('code', 'like', 'STPM-%')->pluck('code') as $code) {
                if (preg_match('/\ASTPM-([0-9]+)\z/', $code, $matches)) {
                    $lastNumber = max($lastNumber, (int) $matches[1]);
                }
            }

            DB::table('partner_code_counters')->where('id', 1)->update(['last_number' => $lastNumber]);
        });
    }

    /** @return list<array{code: string, name: string, contact_name: ?string, phone: string, address: string}> */
    private function partners(): array
    {
        return [
            ['code' => 'STPM-001', 'name' => 'Linda MBG', 'contact_name' => 'Linda', 'phone' => '082134285671', 'address' => 'Parilangke'],
            ['code' => 'STPM-002', 'name' => 'Pangkalan Mendui', 'contact_name' => null, 'phone' => '082265012225', 'address' => 'Bungku'],
            ['code' => 'STPM-003', 'name' => 'Gusti Salonsa', 'contact_name' => 'Gusti', 'phone' => '082187804284', 'address' => 'Salonsa'],
            ['code' => 'STPM-004', 'name' => 'Toko Ana', 'contact_name' => 'Hj Ana', 'phone' => '082259465069', 'address' => 'Bungku'],
            ['code' => 'STPM-005', 'name' => 'Toko Cahaya Lembon', 'contact_name' => null, 'phone' => '082259801033', 'address' => 'Lembon'],
            ['code' => 'STPM-006', 'name' => 'Warung Adi Putra Beteleme', 'contact_name' => null, 'phone' => '082291772725', 'address' => 'Beteleme'],
            ['code' => 'STPM-007', 'name' => 'Ibu Darmiah', 'contact_name' => 'Darmiah', 'phone' => '082240502299', 'address' => 'Bungku'],
            ['code' => 'STPM-008', 'name' => 'SPBU Koroloam', 'contact_name' => null, 'phone' => '082196424309', 'address' => 'Bungku'],
            ['code' => 'STPM-009', 'name' => 'Hj Ati Beteleme', 'contact_name' => 'Hj Ati', 'phone' => '082195365186', 'address' => 'Beteleme'],
            ['code' => 'STPM-010', 'name' => 'Alief Pebatae', 'contact_name' => null, 'phone' => '082292852928', 'address' => 'Bumi Raya'],
            ['code' => 'STPM-011', 'name' => 'Anugrah Ambunu', 'contact_name' => null, 'phone' => '081332303777', 'address' => 'Topogaro'],
            ['code' => 'STPM-012', 'name' => 'Kios Ramadhan', 'contact_name' => null, 'phone' => '085213485447', 'address' => 'Beteleme'],
            ['code' => 'STPM-013', 'name' => 'Pangkalan 3 Putri', 'contact_name' => 'Syubah', 'phone' => '081341181384', 'address' => 'Tudua'],
            ['code' => 'STPM-014', 'name' => 'Kios Kalembiro', 'contact_name' => 'Jenab', 'phone' => '081241900700', 'address' => 'Bahomoleo'],
            ['code' => 'STPM-015', 'name' => 'Sius Bawu Salonsa', 'contact_name' => 'Srinawa Prianti', 'phone' => '082259884418', 'address' => 'Salonsa'],
            ['code' => 'STPM-016', 'name' => 'SPBU Tompira', 'contact_name' => null, 'phone' => '085792580834', 'address' => 'Tompira'],
            ['code' => 'STPM-017', 'name' => 'Adhil Beteleme', 'contact_name' => 'Adil Saputra', 'phone' => '085394888873', 'address' => 'Beteleme'],
            ['code' => 'STPM-018', 'name' => 'Syahriel Bahomatefe', 'contact_name' => 'Jumiati', 'phone' => '081355867527', 'address' => 'Bahomatefe'],
            ['code' => 'STPM-019', 'name' => 'Amira Salonsa', 'contact_name' => 'Mirayana', 'phone' => '082291563947', 'address' => 'Salonsa'],
            ['code' => 'STPM-020', 'name' => 'Toko Noval', 'contact_name' => 'Fitriani', 'phone' => '085341732286', 'address' => 'Bahomahoni'],
            ['code' => 'STPM-021', 'name' => 'Papa Ricky', 'contact_name' => 'Ricky', 'phone' => '082349319714', 'address' => 'Bungku'],
            ['code' => 'STPM-022', 'name' => 'Hamid Sampeantaba', 'contact_name' => 'Abdul Hamid', 'phone' => '081355261960', 'address' => 'Sampeantaba'],
            ['code' => 'STPM-023', 'name' => 'Hj Bungi', 'contact_name' => null, 'phone' => '082293269395', 'address' => 'Bungku'],
            ['code' => 'STPM-024', 'name' => 'Toko Hijo', 'contact_name' => 'Hasbiati', 'phone' => '082147710449', 'address' => 'Bungku'],
            ['code' => 'STPM-025', 'name' => 'Bundes', 'contact_name' => 'Hariyati', 'phone' => '082293898290', 'address' => 'Bahomohai'],
            ['code' => 'STPM-026', 'name' => 'Sinar Wajo Salonsa', 'contact_name' => null, 'phone' => '082310527779', 'address' => 'Salonsa'],
            ['code' => 'STPM-027', 'name' => 'TK Merah Putih Taliwang', 'contact_name' => null, 'phone' => '081343905905', 'address' => 'Lembon'],
            ['code' => 'STPM-028', 'name' => 'Toko Indah Lembon', 'contact_name' => null, 'phone' => '085146394337', 'address' => 'Lembon'],
            ['code' => 'STPM-029', 'name' => 'Toko Aqilah', 'contact_name' => null, 'phone' => '081241816061', 'address' => 'Bungku'],
            ['code' => 'STPM-030', 'name' => 'Depot Air Brandon', 'contact_name' => null, 'phone' => '082197238970', 'address' => 'Beteleme'],
            ['code' => 'STPM-031', 'name' => 'Lorong Sehati', 'contact_name' => 'Mardalena Lamerimpo', 'phone' => '085298082676', 'address' => 'Beteleme'],
            ['code' => 'STPM-032', 'name' => 'Pangkalan Awaludin Ungkai', 'contact_name' => null, 'phone' => '085399097240', 'address' => 'Emea'],
            ['code' => 'STPM-033', 'name' => 'Dewi Putra Beteleme', 'contact_name' => null, 'phone' => '082291731678', 'address' => 'Beteleme'],
            ['code' => 'STPM-034', 'name' => 'WM Indonesia', 'contact_name' => 'Hj Darmawati', 'phone' => '082189465453', 'address' => 'Bungku'],
            ['code' => 'STPM-035', 'name' => 'Yanti Umpanga', 'contact_name' => 'Yanti', 'phone' => '081543438219', 'address' => 'Umpanga'],
            ['code' => 'STPM-036', 'name' => 'UR Bahodopi', 'contact_name' => 'Hj Hera Ismail', 'phone' => '082290033940', 'address' => 'Bahodopi'],
            ['code' => 'STPM-037', 'name' => 'UR Topogaro', 'contact_name' => 'Hj Hera Ismail', 'phone' => '082290033940', 'address' => 'Topogaro'],
            ['code' => 'STPM-038', 'name' => 'UR Bungku', 'contact_name' => 'Hj Hera Ismail', 'phone' => '082290033940', 'address' => 'Bungku'],
            ['code' => 'STPM-039', 'name' => 'UR Poranda', 'contact_name' => 'Hj Hera Ismail', 'phone' => '082290033940', 'address' => 'Poranda'],
            ['code' => 'STPM-040', 'name' => 'BTI', 'contact_name' => 'Hj Hera Ismail', 'phone' => '082290033940', 'address' => 'Bahodopi'],
            ['code' => 'STPM-041', 'name' => 'DSI', 'contact_name' => 'Hilda', 'phone' => '082290779313', 'address' => 'Bahodopi'],
            ['code' => 'STPM-042', 'name' => 'SPBU Bahodopi', 'contact_name' => 'Hilda', 'phone' => '082290779313', 'address' => 'Bahodopi'],
            ['code' => 'STPM-043', 'name' => 'CV MMU', 'contact_name' => 'Milda', 'phone' => '085395027252', 'address' => 'Bungku'],
        ];
    }
}
