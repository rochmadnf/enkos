export type NamedLocationOption = { id: string; name: string };
export type LocationEmployee = {
    id: string;
    name: string;
    job_position: string;
    employment_type_label: string;
    is_active: boolean;
};
export type LocationRecord = {
    id: string;
    name: string;
    type: string;
    type_label: string;
    manager: NamedLocationOption;
    address: string;
    latitude: number | null;
    longitude: number | null;
    photos?: { id: string; url: string; is_primary: boolean }[];
};
