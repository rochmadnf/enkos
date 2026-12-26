import { useUploadPolicy } from '@/hooks/use-upload-policy';
import { policyOutput } from '@/lib/upload-policy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, setLayoutProps } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, SaveIcon, ReloadIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { RequiredMark } from '@/components/required-mark';
import { SearchableCombobox } from '@/components/searchable-combobox';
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
import { createLocationSchema } from '@/schemas/location';
import { validate, focusFirstError } from '@/lib/validation';
import type { OptionRoute } from '@/lib/remote-options';
import {
    index,
    create,
    edit,
    store,
    update,
    managers,
    reverseGeocode,
} from '@/actions/App/Http/Controllers/LocationController';
import type { AppLayoutProps } from '@/types/ui';
import type { LocationRecord, NamedLocationOption } from './types';

export default function LocationForm({
    record,
    types,
    photoLimits,
    maxUploadBytes,
}: {
    record: LocationRecord | null;
    types: Record<string, string>;
    photoLimits: PhotoLimits;
    maxUploadBytes: number | null;
}) {
    const managerRoute: OptionRoute = useMemo(
        () => (query) => managers.url({ query: { ...query, location_id: record?.id } }),
        [record?.id],
    );
    const policy = useUploadPolicy('location');
    const schema = useMemo(
        () => createLocationSchema(photoLimits, maxUploadBytes ?? Infinity, policy),
        [photoLimits, maxUploadBytes, policy],
    );
    const photos: GalleryValue = {
        photos: (record?.photos ?? []).map((p) => ({ key: p.id, storedId: p.id, url: p.url })),
        primaryKey: record?.photos?.find((p) => p.is_primary)?.id ?? null,
        removedIds: [],
    };
    const { form, bind } = useValibotForm(schema, {
        name: record?.name ?? '',
        type: (record?.type ?? '') as 'truck',
        manager_id: record?.manager.id ?? '',
        address: record?.address ?? '',
        latitude: record?.latitude ?? null,
        longitude: record?.longitude ?? null,
        photos,
        _method: record ? 'put' : 'post',
    });
    const [manager, setManager] = useState<NamedLocationOption | null>(record?.manager ?? null);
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
    const title = record ? 'Ubah lokasi' : 'Tambah lokasi';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Lokasi', href: index(), permission: 'locations.view' },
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
                        label="Foto lokasi"
                        value={form.data.photos}
                        output={policyOutput(policy, PHOTO_PRESETS.location)}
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
                        <h2 className="type-title-md">Data lokasi</h2>
                        <FormField
                            {...bind('name')}
                            label="Nama lokasi"
                            placeholder="Contoh: Gudang Palu"
                            required
                            maxLength={255}
                            error={form.errors.name}
                            disabled={form.processing}
                        />
                        <Field data-invalid={!!form.errors.type}>
                            <FieldLabel htmlFor="type">
                                Tipe lokasi
                                <RequiredMark />
                            </FieldLabel>
                            <Select
                                id="type"
                                label="Tipe lokasi"
                                value={form.data.type}
                                options={[
                                    { value: '', label: 'Pilih tipe lokasi' },
                                    ...Object.entries(types).map(([value, label]) => ({ value, label })),
                                ]}
                                disabled={form.processing}
                                invalid={!!form.errors.type}
                                describedBy={form.errors.type ? 'type-error' : undefined}
                                onChange={(value) => {
                                    form.setData('type', value as 'truck');
                                    form.clearErrors('type');
                                }}
                            />
                            {form.errors.type && <FieldError id="type-error">{form.errors.type}</FieldError>}
                        </Field>
                        <Field data-invalid={!!form.errors.manager_id}>
                            <FieldLabel htmlFor="manager_id">
                                Penanggung jawab
                                <RequiredMark />
                            </FieldLabel>
                            <SearchableCombobox
                                id="manager_id"
                                label="Penanggung jawab"
                                value={manager}
                                getLabel={(p) => p.name}
                                route={managerRoute}
                                disabled={form.processing}
                                invalid={!!form.errors.manager_id}
                                describedBy={form.errors.manager_id ? 'manager_id-error' : undefined}
                                onChange={(value) => {
                                    setManager(value);
                                    form.setData('manager_id', value?.id ?? '');
                                    form.clearErrors('manager_id');
                                }}
                            />
                            <p className="type-body-sm text-muted-foreground">
                                Pegawai aktif yang belum menjadi penanggung jawab lokasi lain.
                            </p>
                            {form.errors.manager_id && (
                                <FieldError id="manager_id-error">{form.errors.manager_id}</FieldError>
                            )}
                        </Field>
                        <Field data-invalid={!!form.errors.address}>
                            <FieldLabel htmlFor="address">
                                Alamat lokasi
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
                        {form.processing ? 'Menyimpan…' : 'Simpan lokasi'}
                    </Button>
                </div>
            </form>
        </div>
    );
}
LocationForm.layout = { title: 'Lokasi' };
