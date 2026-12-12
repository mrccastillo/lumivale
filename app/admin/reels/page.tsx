import Link from "next/link";
import { ContentOrder } from "@/app/admin/content-order";
import { notFound } from "next/navigation";
import { requireAdminAccess } from "@/lib/admin-auth";
import { getMongoDb } from "@/lib/mongodb";
import { getReels } from "@/lib/reels";
import { ReelActions, ReelForm } from "./reel-form";
import { LuCircleCheck, LuClapperboard, LuExternalLink, LuFileClock, LuPlus, LuVideo } from "react-icons/lu";
import styles from "./reels.module.css";
export default async function AdminReelsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> } = {}) {
  await requireAdminAccess();
  const reels = await getReels(await getMongoDb());
  const params = await searchParams;
  const editId = typeof params?.edit === "string" ? params.edit : "";
  const editing = reels.find(reel => reel.id === editId);
  if (editId && !editing) notFound();
  return <section className={styles.page}>
    <header className={styles.header}>
      <div><h1>Reels</h1><p>Manage the reel gallery below the homepage Results section.</p></div>
      <Link href="/admin/reels?new=1" className={styles.add}><LuPlus size={16} aria-hidden /> Add reel</Link>
    </header>
    {params?.new === "1" || editing ? <ReelForm key={editing?.id || "new"} reel={editing} /> : <>
      <p className={styles.count}>{reels.length} reels &middot; {reels.filter(reel => reel.status === "published").length} published</p>
      {reels.length ? (
        <ContentOrder
          key={JSON.stringify(reels.map(({ id }) => id).sort())}
          className={styles.list}
          endpoint="/api/admin/reorder/reels"
          items={reels.map((reel) => ({
            id: reel.id,
            title: reel.title,
            content: (
              <article className={styles.row}>
                {reel.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={styles.thumbnail} src={reel.thumbnailUrl} alt={reel.title} />
                ) : <div className={styles.placeholder} aria-label="No thumbnail"><LuClapperboard size={22} aria-hidden /></div>}
                <div className={styles.details}>
                  <span className={reel.status === "published" ? styles.published : styles.draft}>
                    {reel.status === "published" ? <LuCircleCheck size={13} aria-hidden /> : <LuFileClock size={13} aria-hidden />}
                    {reel.status === "published" ? "Published" : "Draft"}
                  </span>
                  <h2>{reel.title}</h2>
                  <p className={styles.meta}><LuVideo size={14} aria-hidden /> {reel.clientName} &middot; {reel.platform}</p>
                </div>
                <div className={styles.rowActions}>
                  <a href={reel.url} target="_blank" rel="noopener noreferrer" className={styles.reelAction}>
                    <LuExternalLink size={15} aria-hidden /> View original
                  </a>
                  <ReelActions reel={reel} />
                </div>
              </article>
            ),
          }))}
        />
      ) : <div className={styles.empty}><h2>No reels yet</h2><p>Add a reel, upload a thumbnail, and publish it to show it below Results.</p><Link href="/admin/reels?new=1">Add your first reel &#8599;</Link></div>}
    </>}
  </section>;
}
