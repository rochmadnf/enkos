import { Link, setLayoutProps } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SaveIcon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { RequiredMark } from '@/components/required-mark';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { JobPositionSchema } from '@/schemas/job-position';
import type { AppLayoutProps } from '@/types/ui';
import type { JobPositionRecord } from './index';
import { index, create, edit, store, update } from '@/actions/App/Http/Controllers/JobPositionController';

export default function JobPositionForm({ record }: { record: JobPositionRecord | null }) {
    const { form, submit, bind } = useValibotForm(JobPositionSchema, {
        name: record?.name ?? '',
        is_active: record?.is_active ?? true,
        only_one: record?.only_one ?? false,
    });
    const title = record ? 'Ubah jabatan' : 'Tambah jabatan';
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Jabatan', href: index(), permission: 'job-positions.view' },
            { title, href: record ? edit(record.id) : create() },
        ],
    });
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
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (record) submit('put', update.url(record.id));
                    else submit('post', store.url());
                }}
            >
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    <FormField
                        label="Nama jabatan"
                        placeholder="Contoh: Kepala Operasional"
                        autoFocus
                        required
                        maxLength={100}
                        disabled={form.processing}
                        error={form.errors.name}
                        {...bind('name')}
                    />
                    <Field data-invalid={!!form.errors.is_active} className="gap-2">
                        <FieldLabel htmlFor="is_active" className="gap-0">
                            Status jabatan
                            <RequiredMark />
                        </FieldLabel>
                        <Select
                            id="is_active"
                            label="Status jabatan"
                            value={form.data.is_active ? 'active' : 'inactive'}
                            options={[
                                { value: 'active', label: 'Aktif' },
                                { value: 'inactive', label: 'Tidak Aktif' },
                            ]}
                            disabled={form.processing}
                            invalid={!!form.errors.is_active}
                            describedBy={form.errors.is_active ? 'is_active-error' : undefined}
                            onChange={(value) => {
                                form.setData('is_active', value === 'active');
                                form.clearErrors('is_active');
                            }}
                        />
                        {form.errors.is_active && <FieldError id="is_active-error">{form.errors.is_active}</FieldError>}
                    </Field>
                </div>
                <Field data-invalid={!!form.errors.only_one} className="gap-2">
                    <FieldLabel htmlFor="only_one" className="min-h-11 cursor-pointer gap-3 type-body-md">
                        <Checkbox
                            id="only_one"
                            name="only_one"
                            checked={form.data.only_one}
                            disabled={form.processing}
                            aria-invalid={!!form.errors.only_one}
                            aria-describedby={['only_one-help', form.errors.only_one && 'only_one-error']
                                .filter(Boolean)
                                .join(' ')}
                            onCheckedChange={(checked) => {
                                form.setData('only_one', checked);
                                form.clearErrors('only_one');
                            }}
                        />
                        Hanya untuk satu pegawai aktif
                    </FieldLabel>
                    {form.errors.only_one && <FieldError id="only_one-error">{form.errors.only_one}</FieldError>}
                </Field>
                <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={form.processing}>
                        <HugeiconsIcon icon={SaveIcon} className="size-5" aria-hidden="true" />
                        {form.processing ? 'Menyimpan…' : 'Simpan jabatan'}
                    </Button>
                    <Button
                        variant="outline"
                        disabled={form.processing}
                        render={<Link href={index()} />}
                        nativeButton={false}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} className="size-5" aria-hidden="true" />
                        Batal
                    </Button>
                </div>
            </form>
        </div>
    );
}

JobPositionForm.layout = { title: 'Jabatan' };
