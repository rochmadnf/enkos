import { beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import Obligations from '@/pages/finance/obligations';
import ObligationParty from '@/pages/finance/obligation-party';
import { Button } from '@/components/ui/button';
import { ResourceDataTable } from '@/components/resource-data-table';
import { ObligationListingSchema, ObligationPartyListingSchema } from '@/schemas/finance-obligations';

const state = vi.hoisted(() => ({ can: {} as Record<string, boolean> }));
vi.mock('@inertiajs/react', async (original) => ({
    ...(await original<typeof import('@inertiajs/react')>()),
    setLayoutProps: vi.fn(),
    usePage: () => ({ props: { auth: { can: state.can } } }),
}));
vi.mock('@/components/data-table', () => ({
    createDataTableColumnHelper: () => ({
        columns: (columns: unknown) => columns,
        accessor: (id: string, options: object) => ({ id, ...options }),
        display: (options: object) => options,
    }),
}));
const id = '00000000-0000-4000-8000-000000000001';
const summary = {
    receivable: '0',
    debt: '0',
    document_count: 0,
    amount: '0',
    principal: '0',
    paid: '0',
    outstanding: '0',
};
const resources = {
    data: [],
    links: { first: null, last: null, prev: null, next: null },
    meta: { current_page: 1, per_page: 15, total: 0, last_page: 1, from: null, to: null, links: [], path: '' },
};
function nodes(node: ReactNode): ReactElement<any>[] {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    return [node as ReactElement<any>, ...nodes((node as ReactElement<any>).props.children)];
}
function buttons(node: ReactNode) {
    return nodes(node).filter((element) => element.type === Button);
}
function detail(kind: 'supplier' | 'loan_given' | 'sales_receivable' = 'supplier') {
    return nodes(
        ObligationParty({
            filters: { party: id, kind, status: 'outstanding' },
            party: { id, name: 'Pihak', kind },
            resources,
            summary,
            asOf: '2026-12-22',
        }),
    );
}
function actions(kind: 'supplier' | 'loan_given' | 'sales_receivable' = 'supplier', changes = {}) {
    const table = detail(kind).find((node) => node.type === ResourceDataTable)!;
    return buttons(
        table.props.columns
            .find((column: any) => column.id === 'actions')
            .cell({ row: { original: { id, kind, outstanding: '500000', can_disburse: false, ...changes } } }),
    );
}
beforeEach(() => {
    state.can = {};
});
it('uses the dedicated validated schema and reloads summary when listing filters change', () => {
    const tree = nodes(Obligations({ filters: {}, resources, summary, asOf: '2026-12-22' }));
    const table = tree.find((node) => node.type === ResourceDataTable)!;
    expect(table.props.filterSchema).toBe(ObligationListingSchema);
    expect(table.props.reloadProps).toContain('summary');
    expect(table.props.inlineFeedback).toBe(true);
    expect(detail().find((node) => node.type === ResourceDataTable)!.props.filterSchema).toBe(
        ObligationPartyListingSchema,
    );
});
it('shows supplier settlement only with its permission and passes exact form context', () => {
    state.can['finance.obligations.manage'] = true;
    expect(actions()).toHaveLength(0);
    state.can['finance.suppliers.pay'] = true;
    expect(actions()[0].props.render.props.href.url).toBe(
        `/finance/create?operation=transaction&kind=settlement&obligation_id=${id}`,
    );
    expect(actions('supplier', { outstanding: '0' })).toHaveLength(0);
});
it('allows loan disbursement without cash and separates its permission from supplier settlement', () => {
    state.can['finance.suppliers.pay'] = true;
    expect(actions('loan_given', { outstanding: '0', can_disburse: true })).toHaveLength(0);
    state.can['finance.obligations.manage'] = true;
    expect(actions('loan_given', { outstanding: '0', can_disburse: true })[0].props.render.props.href.url).toBe(
        `/finance/create?operation=transaction&kind=loan_principal&obligation_id=${id}`,
    );
});
it('gates opening receivable and loan creation by obligation management permission', () => {
    const render = () =>
        buttons(Obligations({ filters: {}, resources, summary, asOf: '2026-12-22' })).filter((node) =>
            node.props.render?.props.href?.url.includes('operation=obligation'),
        );
    expect(render()).toHaveLength(0);
    state.can['finance.obligations.manage'] = true;
    expect(render().map((node) => node.props.render.props.href.url)).toEqual(
        ['receivable', 'loan_given', 'loan_received'].map(
            (kind) => `/finance/create?operation=obligation&kind=${kind}`,
        ),
    );
});

it('offers supplier bill creation only to supplier payment managers', () => {
    const supplierAction = () =>
        buttons(Obligations({ filters: {}, resources, summary, asOf: '2026-12-22' })).filter(
            (node) => node.props.render?.props.href?.url === '/finance/create?operation=obligation&kind=supplier',
        );
    state.can['finance.obligations.manage'] = true;
    expect(supplierAction()).toHaveLength(0);
    state.can['finance.suppliers.pay'] = true;
    expect(supplierAction()).toHaveLength(1);
});

it('offers sales receipt navigation only with sales viewing and payment permissions', () => {
    state.can['sales.payments.create'] = true;
    expect(actions('sales_receivable')).toHaveLength(0);
    state.can['sales.view'] = true;
    expect(actions('sales_receivable')[0].props.render.props.href.url).toBe(`/counter-sales/${id}`);
});
