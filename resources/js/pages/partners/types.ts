export type PartnerRecord = {
    id: string;
    code: string;
    name: string;
    contact_name: string;
    phone: string;
    address: string;
    is_active: boolean;
    latitude: number | null;
    longitude: number | null;
    photos?: { id: string; url: string; is_primary: boolean }[];
};
