import { useUploadPolicy } from '@/hooks/use-upload-policy';
import { policyOutput } from '@/lib/upload-policy';
import { filterPhone } from '@/lib/input-filters';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, setLayoutProps } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, SaveIcon, ReloadIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { RequiredMark } from '@/components/required-mark';
import { LocationMap, type LocationMapHandle, type MapPoint } from '@/components/map/location-map';
import { PhotoGallery } from '@/components/photos/photo-gallery';
import { PHOTO_PRESETS } from '@/lib/photos/editor';
import { galleryChanges, type GalleryValue, type PhotoLimits } from '@/lib/photos/gallery';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { createAddressLookup, type AddressLookupStatus } from '@/lib/maps/address-lookup';
import { createPartnerSchema } from '@/schemas/partner';
import { validate, focusFirstError } from '@/lib/validation';
import { index, create, edit, store, update, reverseGeocode } from '@/actions/App/Http/Controllers/PartnerController';
import type { AppLayoutProps } from '@/types/ui';
import type { PartnerRecord } from './types';

export default function PartnerForm({
    record,
    photoLimits,
    maxUploadBytes,
}: {
    record: PartnerRecord | null;
    photoLimits: PhotoLimits;
    maxUploadBytes: number | null;
}) {
    const policy = useUploadPolicy('partner');
    const schema = useMemo(
        () => createPartnerSchema(photoLimits, maxUploadBytes ?? Infinity, policy),
        [photoLimits, maxUploadBytes, policy],
    );
    const photos: GalleryValue = {
        photos: (record?.photos ?? []).map((p) => ({ key: p.id, storedId: p.id, url: p.url })),
        primaryKey: record?.photos?.find((p) => p.is_primary)?.id ?? null,
        removedIds: [],
    };
    const { form, bind } = useValibotForm(schema, {
        name: record?.name ?? '',
        contact_name: record?.contact_name ?? '',
        phone: record?.phone ?? '',
        is_active: record?.is_active ?? true,
        address: record?.address ?? '',
        latitude: record?.latitude ?? null,
        longitude: record?.longitude ?? null,
        photos,
        _method: record ? 'put' : 'post',
    });
    const mapInput = useRef<LocationMapHandle>(null);
    const [geoStatus, setGeoStatus] = useState<AddressLookupStatus>('idle');
    const lookup = useMemo(
        () =>
            createAddressLookup(
                (point) => reverseGeocode.url({ query: point }),
                (address) => {
                    form.setData('address', address);
                    form.clearErrors('address');
                },
                setGeoStatus,
            ),
        [form.setData, form.clearErrors],
    );
    useEffect(() => () => lookup.cancel(), [lookup]);
    const title = record ? 'Ubah Mitra' : 'Tambah Mitra';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Mitra', href: index(), permission: 'partners.view' },
            { title, href: record ? edit(record.id) : create() },
        ],
    });
    const point =
        form.data.latitude === null || form.data.longitude === null
            ? null
            : { latitude: form.data.latitude, longitude: form.data.longitude };
    function changePoint(value: MapPoint | null) {
        if (form.processing) return;
        form.setData('latitude', value?.latitude ?? null);
        form.setData('longitude', value?.longitude ?? null);
        form.clearErrors('latitude', 'longitude');
        lookup.select(value);
    }
    function save() {
        if (form.processing || mapInput.current?.validate() === false) return;
        const parsed = validate(schema, form.data);
        if (!parsed.success) {
            form.clearErrors();
            form.setError(parsed.errors);
            focusFirstError(parsed.errors);
            return;
        }
        lookup.cancel();
        setGeoStatus('idle');
        const { photos: gallery, ...data } = parsed.data;
        const changes = galleryChanges(gallery);
        form.transform(() => ({
            ...data,
            retained_ids: changes.retainedIds,
            replaced: changes.replaced,
            added: changes.added,
            removed_ids: changes.removedIds,
            primary: changes.primary,
        }));
        form.post(record ? update.url(record.id) : store.url(), {
            forceFormData: true,
            onError: (errors) => {
                const galleryError = Object.entries(errors).find(([key]) =>
                    /^(added|replaced|removed_ids|retained_ids|primary)(\.|$)/.test(key),
                );
                if (galleryError) {
                    form.setError('photos', galleryError[1]);
                    focusFirstError({ photos: galleryError[1] });
                } else focusFirstError(errors);
            },
        });
    }
    const photoErrors = Object.fromEntries(
        form.data.photos.photos.flatMap((p) => {
            const changed = galleryChanges(form.data.photos);
            const at = p.storedId
                ? changed.replaced.findIndex((r) => r.id === p.storedId)
                : changed.added.findIndex((a) => a.key === p.key);
            const error = form.errors[`${p.storedId ? 'replaced' : 'added'}.${at}.file` as keyof typeof form.errors];
            return error ? [[p.key, error]] : [];
        }),
    );
    return (
        <div className="flex w-full min-w-0 flex-col gap-4">
            <AppHead title={title} />
            <div className="flex items-center gap-3">
                <BackButton href={index()} />
                <h1 className="type-display-lg">{title}</h1>
            </div>
            <form
                noValidate
                aria-busy={form.processing}
                className="flex min-w-0 flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    save();
                }}
            >
                <div className="min-w-0 rounded-xl border border-border p-4 md:p-5 [&_[data-slot=photo-image]]:max-h-none">
                    <PhotoGallery
                        id="photos"
                        label="Foto lokasi Mitra"
                        value={form.data.photos}
                        output={policyOutput(policy, PHOTO_PRESETS.partner)}
                        limits={photoLimits}
                        disabled={form.processing}
                        error={form.errors.photos}
                        photoErrors={photoErrors}
                        onChange={(value) => {
                            form.setData('photos', value);
                            form.clearErrors('photos');
                        }}
                    />
                </div>
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
                        <h2 className="type-title-md">Data Mitra</h2>
                        <FormField
                            id="code"
                            label="Kode Mitra"
                            value={record?.code ?? 'Dibuat otomatis saat disimpan'}
                            readOnly
                        />
                        <FormField
                            {...bind('name')}
                            label="Nama Mitra"
                            placeholder="Contoh: Bengkel Jaya"
                            required
                            minLength={2}
                            maxLength={120}
                            error={form.errors.name}
                            disabled={form.processing}
                        />
                        <FormField
                            {...bind('contact_name')}
                            label="Nama penanggung jawab/pemilik"
                            required
                            minLength={2}
                            maxLength={120}
                            error={form.errors.contact_name}
                            disabled={form.processing}
                        />
                        <FormField
                            {...bind('phone')}
                            label="Nomor HP/WA"
                            type="tel"
                            inputMode="tel"
                            filterValue={filterPhone}
                            placeholder="Contoh: 081234567890"
                            required
                            error={form.errors.phone}
                            disabled={form.processing}
                        />
                        <Field data-invalid={!!form.errors.is_active}>
                            <FieldLabel htmlFor="is_active">
                                Status Mitra
                                <RequiredMark />
                            </FieldLabel>
                            <Select
                                id="is_active"
                                label="Status Mitra"
                                value={form.data.is_active ? 'active' : 'inactive'}
                                options={[
                                    { value: 'active', label: 'Aktif' },
                                    { value: 'inactive', label: 'Nonaktif' },
                                ]}
                                onChange={(value) => {
                                    form.setData('is_active', value === 'active');
                                    form.clearErrors('is_active');
                                }}
                                disabled={form.processing}
                                invalid={!!form.errors.is_active}
                                describedBy={form.errors.is_active ? 'is_active-error' : undefined}
                            />
                            {form.errors.is_active && (
                                <FieldError id="is_active-error">{form.errors.is_active}</FieldError>
                            )}
                        </Field>
                        <Field data-invalid={!!form.errors.address}>
                            <FieldLabel htmlFor="address">
                                Alamat
                                <RequiredMark />
                            </FieldLabel>
                            <Textarea
                                id="address"
                                name="address"
                                required
                                value={form.data.address}
                                maxLength={2000}
                                disabled={form.processing}
                                aria-invalid={!!form.errors.address}
                                aria-describedby={form.errors.address ? 'address-error' : 'address-help'}
                                onChange={(e) => {
                                    lookup.cancel();
                                    setGeoStatus('idle');
                                    form.setData('address', e.target.value);
                                    form.clearErrors('address');
                                }}
                            />
                            <p id="address-help" className="type-body-sm text-muted-foreground">
                                Pin baru mengganti alamat saat pencarian berhasil. Alamat tetap dapat Anda ubah.
                            </p>
                            {form.errors.address && <FieldError id="address-error">{form.errors.address}</FieldError>}
                        </Field>
                    </section>
                    <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
                        <h2 className="type-title-md">
                            Titik lokasi <span className="type-body-sm text-muted-foreground">(opsional)</span>
                        </h2>
                        <div inert={form.processing}>
                            <LocationMap
                                id="location_coordinates"
                                ref={mapInput}
                                fieldNames={{ latitude: 'latitude', longitude: 'longitude' }}
                                errors={{ latitude: form.errors.latitude, longitude: form.errors.longitude }}
                                disabled={form.processing}
                                value={point}
                                mode="edit"
                                onChange={changePoint}
                            />
                        </div>
                        {geoStatus === 'loading' && (
                            <p role="status" className="type-body-sm text-muted-foreground">
                                Mencari alamat…
                            </p>
                        )}
                        {geoStatus === 'success' && (
                            <p role="status" className="type-body-sm text-muted-foreground">
                                Alamat diperbarui dari titik peta.
                            </p>
                        )}
                        {geoStatus === 'error' && (
                            <div className="flex flex-col gap-3">
                                <p role="alert" className="type-body-sm">
                                    Alamat dari peta gagal dimuat. Isi alamat secara manual atau coba lagi.
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={form.processing}
                                    onClick={() => changePoint(point)}
                                >
                                    <HugeiconsIcon icon={ReloadIcon} />
                                    Coba lagi
                                </Button>
                            </div>
                        )}
                    </section>
                </div>
                <div className="flex flex-wrap justify-end gap-3">
                    <Button
                        variant="outline"
                        disabled={form.processing}
                        render={<Link href={index()} />}
                        nativeButton={false}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                        Batal
                    </Button>
                    <Button type="submit" disabled={form.processing}>
                        <HugeiconsIcon icon={SaveIcon} />
                        {form.processing ? 'Menyimpan…' : 'Simpan Mitra'}
                    </Button>
                </div>
            </form>
        </div>
    );
}
PartnerForm.layout = { title: 'Mitra' };
