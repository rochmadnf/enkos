import { createInertiaApp } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import { createRoot } from 'react-dom/client';
import EmployeeForm from '@/pages/employees/form';
import type { EmployeeRecord } from '@/pages/employees/types';
import '@/../css/app.css';

const options = {
    religions: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Kepercayaan'].map((label, index) => ({
        id: index + 1,
        label,
    })),
    relationships: ['Ayah', 'Ibu', 'Suami', 'Istri', 'Anak', 'Saudara', 'Lainnya'].map((label, index) => ({
        id: index === 6 ? 17 : index + 1,
        label,
    })),
    genders: { male: 'Laki-laki', female: 'Perempuan' },
    employmentTypes: { permanent: 'Tetap', contract: 'Kontrak', daily: 'Harian' },
    positions: [
        { id: '019b5e44-1234-7123-8123-123456789a99', name: 'Jabatan tersimpan', is_active: false, only_one: false },
    ],
    roles: [],
    initialPassword: 'contoh_saja',
};
const params = new URLSearchParams(window.location.search);
const record: EmployeeRecord | null = params.has('edit')
    ? {
          id: '019b5e44-1234-7123-8123-123456789a01',
          code: 'STPP-001',
          name: 'Pegawai Contoh',
          gender: 'female',
          gender_label: 'Perempuan',
          religion: 1,
          religion_label: 'Islam',
          birth_date: '1995-02-28',
          email: 'pegawai@example.test',
          phone: '081234567890',
          address: 'Alamat contoh',
          photo_url: null,
          emergency_name: 'Kontak Contoh',
          emergency_relationship: 1,
          relationship_label: 'Ayah',
          emergency_relationship_other: null,
          emergency_phone: '081234567891',
          emergency_address: 'Alamat darurat contoh',
          job_position_id: '019b5e44-1234-7123-8123-123456789a99',
          job_position: { id: '019b5e44-1234-7123-8123-123456789a99', name: 'Jabatan tersimpan' },
          employment_type: 'permanent',
          employment_type_label: 'Tetap',
          is_active: true,
          start_date: '2020-01-01',
          end_date: null,
          user: {
              id: '019b5e44-1234-7123-8123-123456789a07',
              name: 'Akun Tersimpan',
              username: 'akun_lama',
              email: 'lama@example.test',
              is_active: true,
              role: 'Kasir',
          },
      }
    : null;
const page = {
    component: 'employees/form',
    url: window.location.pathname + window.location.search,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        flash: {},
        record,
        options,
        app: {
            name: 'Enkos',
            version: 'preview',
            map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
            login_image_url: null,
            password_image_url: null,
        },
        auth: {
            user: {
                id: '019b5e44-1234-7123-8123-123456789a01',
                name: 'Pratinjau',
                username: 'preview',
                email: 'preview@example.test',
                is_active: true,
                must_change_password: false,
            },
            role: 'Admin',
            can: {
                'users.create': !params.has('limited'),
                'employees.create': true,
                'employees.update': true,
                'employees.view': true,
            },
        },
    },
} satisfies Page;
void createInertiaApp({
    id: 'root',
    page,
    resolve: () => () => <EmployeeForm record={record} options={options} />,
    setup({ el, App, props }) {
        if (el)
            createRoot(el).render(
                <main className="mx-auto max-w-5xl p-4 md:p-8">
                    <App {...props} />
                </main>,
            );
    },
});
