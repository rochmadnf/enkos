<?php

namespace App\Enums;

enum ReligionEnum: int
{
    case Islam = 1;
    case KristenProtestan = 2;
    case Katolik = 3;
    case Hindu = 4;
    case Buddha = 5;
    case Konghucu = 6;
    case KepercayaanLainnya = 7;

    public function label(): string
    {
        return match ($this) {
            self::Islam => 'Islam',
            self::KristenProtestan => 'Kristen Protestan',
            self::Katolik => 'Katolik',
            self::Hindu => 'Hindu',
            self::Buddha => 'Buddha',
            self::Konghucu => 'Konghucu',
            self::KepercayaanLainnya => 'Kepercayaan lainnya',
        };
    }

    /** @return list<array{id: int, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $item): array => ['id' => $item->value, 'label' => $item->label()], self::cases());
    }
}
