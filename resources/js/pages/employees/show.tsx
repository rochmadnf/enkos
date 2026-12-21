import { useEffect, useRef } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { PencilEdit01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { ConfirmAction } from '@/components/confirm-action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { index, show, edit, destroy } from '@/actions/App/Http/Controllers/EmployeeController';
import type { AppLayoutProps } from '@/types/ui';
import type { EmployeeRecord } from './types';
import placeholder from '@public/placeholder.svg?url';

function Details({ title, items }: { title: string; items: [string, string | null | undefined][] }) {
    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
            <h2 className="type-title-md">{title}</h2>
            <dl className="flex flex-col gap-4">
                {items.map(([label, value]) => (
                    <div key={label} className="grid min-w-0 gap-1">
                        <dt className="type-caption text-muted-foreground">{label}</dt>
                        <dd className="type-body-md break-words whitespace-pre-wrap">{value || '—'}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
const dateLabel = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date(`${value.slice(0, 10)}T12:00:00`))
        : '—';
export default function EmployeeShow({ record }: { record: EmployeeRecord }) {
    const { auth } = usePage().props;
    const titleRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        titleRef.current?.scrollIntoView({ block: 'start' });
        titleRef.current?.focus({ preventScroll: true });
    }, [record.id]);
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Pegawai', href: index(), permission: 'employees.view' },
            { title: record.name, href: show(record.id) },
        ],
    });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={record.name} />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <BackButton href={index()} />
                    <h1 ref={titleRef} tabIndex={-1} className="scroll-mt-20 type-display-lg outline-none">
                        Detail pegawai
                    </h1>
                </div>
                <div className="flex flex-wrap gap-3">
                    {auth.can['employees.update'] && (
                        <Button render={<Link href={edit(record.id)} />} nativeButton={false} variant="warning">
                            <HugeiconsIcon icon={PencilEdit01Icon} className="size-5" />
                            Ubah pegawai
                        </Button>
                    )}
                    {auth.can['employees.delete'] && (
                        <ConfirmAction
                            icon={Delete02Icon}
                            label="Hapus pegawai"
                            subject={record.name}
                            tone="delete"
                            title={`Hapus pegawai “${record.name}”?`}
                            description="Data dan foto pegawai akan dihapus permanen. Akun terkait dipertahankan nonaktif dan seluruh sesinya dicabut. Pegawai harus nonaktif dan tidak menjadi penanggung jawab Lokasi. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(record.id)}
                            trigger={
                                <Button variant="destructive">
                                    <HugeiconsIcon icon={Delete02Icon} />
                                    Hapus pegawai
                                </Button>
                            }
                        />
                    )}
                </div>
            </div>
            <section className="flex flex-wrap items-center gap-4 rounded-xl border border-border p-4 md:p-5">
                <img
                    src={record.photo_url ?? placeholder}
                    alt={`Foto ${record.name}`}
                    className="h-40 w-30 rounded-md object-cover"
                />
                <div className="flex min-w-0 flex-col gap-2">
                    <h2 className="type-display-sm break-words">{record.name}</h2>
                    <p className="type-body-md break-words">
                        {record.code} · {record.job_position.name}
                    </p>
                    <Badge variant="secondary">{record.is_active ? 'Aktif' : 'Tidak Aktif'}</Badge>
                </div>
            </section>
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <Details
                    title="Data diri"
                    items={[
                        ['Nama lengkap', record.name],
                        ['Jenis kelamin', record.gender_label],
                        ['Agama', record.religion_label],
                        ['Tanggal lahir', dateLabel(record.birth_date)],
                        ['Email', record.email],
                        ['Nomor HP/WA', record.phone],
                        ['Alamat', record.address],
                    ]}
                />
                <Details
                    title="Kontak darurat"
                    items={[
                        ['Nama lengkap', record.emergency_name],
                        ['Hubungan', record.emergency_relationship_other || record.relationship_label],
                        ['Nomor HP/WA', record.emergency_phone],
                        ['Alamat', record.emergency_address],
                    ]}
                />
                <Details
                    title="Data pekerjaan"
                    items={[
                        ['Kode pegawai', record.code],
                        ['Jabatan', record.job_position.name],
                        ['Lokasi penempatan', record.location?.name],
                        ['Status kepegawaian', record.employment_type_label],
                        ['Status pegawai', record.is_active ? 'Aktif' : 'Tidak Aktif'],
                        ['Tanggal mulai bekerja', dateLabel(record.start_date)],
                        ['Tanggal berhenti bekerja', dateLabel(record.end_date)],
                    ]}
                />
                <Details
                    title="Akun pengguna"
                    items={[
                        ['Nama akun', record.user?.name],
                        ['Username', record.user?.username],
                        ['Email akun', record.user?.email],
                        ['Peran', record.user?.role],
                        ['Status akun', record.user?.is_active ? 'Aktif' : 'Tidak Aktif'],
                    ]}
                />
            </div>
        </div>
    );
}
EmployeeShow.layout = { title: 'Pegawai' };
