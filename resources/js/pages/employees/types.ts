import type { EnumOption } from '@/schemas/employee';
export type EmployeeAccount = {
    id: string;
    name: string;
    username: string;
    email: string;
    is_active: boolean;
    role: string | null;
};
export type EmployeeRecord = {
    id: string;
    code: string;
    location?: { id: string; name: string } | null;
    managed_location?: { id: string; name: string } | null;
    name: string;
    gender: string;
    gender_label: string;
    religion: number;
    religion_label: string;
    birth_date: string;
    email: string | null;
    phone: string;
    address: string;
    photo_url: string | null;
    emergency_name: string;
    emergency_relationship: number;
    relationship_label: string;
    emergency_relationship_other: string | null;
    emergency_phone: string;
    emergency_address: string;
    job_position_id: string;
    job_position: { id: string; name: string };
    employment_type: string;
    employment_type_label: string;
    is_active: boolean;
    start_date: string;
    end_date: string | null;
    user?: EmployeeAccount;
};
export type EmployeeOptions = {
    religions: EnumOption[];
    relationships: EnumOption[];
    genders: Record<string, string>;
    employmentTypes: Record<string, string>;
    positions: { id: string; name: string; is_active: boolean; only_one: boolean }[];
    roles: { id: string; name: string }[];
    initialPassword: string | null;
};

export type EmployeeListRecord = Pick<
    EmployeeRecord,
    | 'location'
    | 'id'
    | 'name'
    | 'photo_url'
    | 'phone'
    | 'job_position'
    | 'employment_type'
    | 'employment_type_label'
    | 'is_active'
>;
