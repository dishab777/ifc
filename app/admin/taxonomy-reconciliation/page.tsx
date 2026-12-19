import { requireAdmin } from "@/lib/auth";
import { AdminSidebar } from "@/components/AdminSidebar";
import { TaxonomyReconciliationManager } from "@/components/TaxonomyReconciliationManager";
export default async function TaxonomyReconciliation(){await requireAdmin();return <main className="admin"><AdminSidebar/><section className="panel"><div className="eyebrow">Owner review required</div><h1>Product taxonomy reconciliation</h1><p className="lead">Stage a proposed owner-reviewed category for each existing product. Saving here never changes the live product category.</p><TaxonomyReconciliationManager/></section></main>}
