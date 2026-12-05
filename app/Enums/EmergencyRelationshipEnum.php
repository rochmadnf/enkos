<?php

namespace App\Enums;

enum EmergencyRelationshipEnum: int
{
    case Suami = 1;
    case Istri = 2;
    case Ayah = 3;
    case Ibu = 4;
    case Kakek = 5;
    case Nenek = 6;
    case Kakak = 7;
    case Adik = 8;
    case Paman = 9;
    case Bibi = 10;
    case Anak = 11;
    case Mertua = 12;
    case Menantu = 13;
    case SaudaraIpar = 14;
    case Sepupu = 15;
    case Wali = 16;
    case Lainnya = 17;

    public function label(): string
    {
        return match ($this) {
            self::Suami => 'Suami',
            self::Istri => 'Istri',
            self::Ayah => 'Ayah',
            self::Ibu => 'Ibu',
            self::Kakek => 'Kakek',
            self::Nenek => 'Nenek',
            self::Kakak => 'Kakak',
            self::Adik => 'Adik',
            self::Paman => 'Paman',
            self::Bibi => 'Bibi',
            self::Anak => 'Anak',
            self::Mertua => 'Mertua',
            self::Menantu => 'Menantu',
            self::SaudaraIpar => 'Saudara Ipar',
            self::Sepupu => 'Sepupu',
            self::Wali => 'Wali',
            self::Lainnya => 'Lainnya',
        };
    }

    /** @return list<array{id: int, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $item): array => ['id' => $item->value, 'label' => $item->label()], self::cases());
    }
}
