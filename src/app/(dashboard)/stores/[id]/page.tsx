import { StoreId } from "@/types";
import StoreDetailView from "./StoreDetailView";

export function generateStaticParams() {
    return [
        { id: 'hotel' },
        { id: 'gukbap' },
        { id: 'lounge6' },
        { id: 'loungeb1' },
    ];
}

export default async function StoreDetailPage({ params }: { params: Promise<{ id: StoreId }> }) {
    const { id } = await params;
    return <StoreDetailView id={id} />;
}
