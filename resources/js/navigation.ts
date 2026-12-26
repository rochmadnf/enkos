import { index as obligationIndex } from '@/routes/finance/obligations';
import { index as financeIndex } from '@/routes/finance';
import { create as partnerPaymentCreate } from '@/routes/partner-payments';
import { index as deliveryIndex } from '@/routes/deliveries';
import { index as driverIndex } from '@/routes/driver';
import { index as counterSalesIndex } from '@/routes/counter-sales';
import { index as stockAdjustmentsIndex } from '@/routes/stock-adjustments';
import { index as salesIndex } from '@/routes/sales';
import { index as cashAccountsIndex } from '@/routes/cash-accounts';
import { index as purchasesIndex } from '@/routes/purchases';
import { index as productsIndex } from '@/routes/products';
import { PackageIcon, DeliveryTruck01Icon } from '@hugeicons/core-free-icons';
import { index as locationsIndex } from '@/actions/App/Http/Controllers/LocationController';
import { index as partnersIndex } from '@/actions/App/Http/Controllers/PartnerController';
import { HandshakeIcon, MapsIcon } from '@hugeicons/core-free-icons';
import { dashboard } from '@/routes';
import { index as employeesIndex } from '@/actions/App/Http/Controllers/EmployeeController';
import { index as usersIndex } from '@/actions/App/Http/Controllers/UserController';
import { index as rolesIndex } from '@/actions/App/Http/Controllers/RoleController';
import { index as jobPositionsIndex } from '@/actions/App/Http/Controllers/JobPositionController';
import { edit as settingsEdit } from '@/actions/App/Http/Controllers/ApplicationSettingController';
import {
    CircleGaugeIcon,
    FileUserIcon,
    UserGroup02Icon,
    UserKeyIcon,
    Settings02Icon,
    Briefcase01Icon,
    Wallet01Icon,
} from '@hugeicons/core-free-icons';

export const navigationItems = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: CircleGaugeIcon,
        permission: 'dashboard.view',
        section: null,
        group: false,
        placement: 'main',
    },
    {
        title: 'Kasir',
        href: counterSalesIndex(),
        icon: Wallet01Icon,
        permission: 'sales.view',
        section: 'Transaksi',
        group: true,
        placement: 'main',
    },
    {
        title: 'Pengiriman',
        href: deliveryIndex(),
        icon: DeliveryTruck01Icon,
        permission: 'deliveries.view',
        section: 'Transaksi',
        group: true,
        placement: 'main',
    },
    {
        title: 'Tugas saya',
        href: driverIndex(),
        icon: DeliveryTruck01Icon,
        permission: 'deliveries.tasks',
        section: 'Transaksi',
        group: true,
        placement: 'main',
    },
    {
        title: 'Tagihan pengiriman',
        href: salesIndex(),
        icon: DeliveryTruck01Icon,
        permission: 'sales.view',
        section: 'Transaksi',
        group: true,
        placement: 'main',
    },
    {
        title: 'Pembelian',
        href: purchasesIndex(),
        icon: DeliveryTruck01Icon,
        permission: 'purchases.view',
        section: 'Transaksi',
        group: true,
        placement: 'main',
    },
    {
        title: 'Koreksi stok',
        href: stockAdjustmentsIndex(),
        icon: PackageIcon,
        permission: 'stock.correct',
        section: 'Transaksi',
        group: true,
        placement: 'main',
    },
    {
        title: 'Pegawai',
        href: employeesIndex(),
        icon: FileUserIcon,
        permission: 'employees.view',
        section: 'Tim & Mitra',
        group: true,
        placement: 'main',
    },
    {
        title: 'Mitra',
        href: partnersIndex(),
        icon: HandshakeIcon,
        permission: 'partners.view',
        section: 'Tim & Mitra',
        group: true,
        placement: 'main',
    },
    {
        title: 'Pengguna',
        href: usersIndex(),
        icon: UserGroup02Icon,
        permission: 'users.view',
        section: 'Manajemen Pengguna',
        group: true,
        placement: 'main',
    },
    {
        title: 'Peran dan Hak Akses',
        href: rolesIndex(),
        icon: UserKeyIcon,
        permission: 'roles.view',
        section: 'Manajemen Pengguna',
        group: true,
        placement: 'main',
    },
    {
        title: 'Jabatan',
        href: jobPositionsIndex(),
        icon: Briefcase01Icon,
        permission: 'job-positions.view',
        section: 'Data Master',
        group: true,
        placement: 'main',
    },
    {
        title: 'Lokasi',
        href: locationsIndex(),
        icon: MapsIcon,
        permission: 'locations.view',
        section: 'Data Master',
        group: true,
        placement: 'main',
    },
    {
        title: 'Produk',
        href: productsIndex(),
        icon: PackageIcon,
        permission: 'products.view',
        section: 'Data Master',
        group: true,
        placement: 'main',
    },
    {
        title: 'Kas & Rekening',
        href: cashAccountsIndex(),
        icon: Wallet01Icon,
        permission: 'cash-accounts.manage',
        section: 'Keuangan',
        group: true,
        placement: 'main',
    },
    {
        title: 'Arus Kas',
        href: financeIndex(),
        icon: Wallet01Icon,
        permission: 'finance.view',
        section: 'Keuangan',
        group: true,
        placement: 'main',
    },
    {
        title: 'Utang & Piutang',
        href: obligationIndex(),
        icon: Wallet01Icon,
        permission: 'finance.view',
        section: 'Keuangan',
        group: true,
        placement: 'main',
    },
    {
        title: 'Pembayaran Mitra',
        href: partnerPaymentCreate(),
        icon: Wallet01Icon,
        permission: 'sales.payments.create',
        section: 'Keuangan',
        group: true,
        placement: 'main',
    },

    {
        title: 'Pengaturan',
        href: settingsEdit(),
        icon: Settings02Icon,
        permission: 'settings.view',
        section: null,
        group: true,
        placement: 'bottom',
    },
];
export function isNavigationActive(url: string, item: (typeof navigationItems)[number]): boolean {
    const path = url.split(/[?#]/)[0];
    const matches = (candidate: (typeof navigationItems)[number]) =>
        path === candidate.href.url || (candidate.group && path.startsWith(`${candidate.href.url}/`));
    return (
        matches(item) &&
        !navigationItems.some((candidate) => candidate.href.url.length > item.href.url.length && matches(candidate))
    );
}
