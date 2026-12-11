import type { FeaturedItem } from "./phone/PhoneFeatured";
import { openMenuAtPointer, openMenuFromKey } from "./ContextMenu";
import { PlayRound } from "./PlayRound";
import { browseMenuItems } from "../lib/browseActions";
import { sourceMenuItems, startPlaySource } from "../lib/playSource";
import { useNavigation } from "../stores/navigation";

function featureMenu(item: FeaturedItem) {
  if (item.target.name === "album" && item.target.param) {
    return browseMenuItems({ type: "album", browseId: item.target.param, title: item.title, subtitle: item.subtitle ?? "", thumb: item.thumb });
  }
  if (item.target.name === "ytplaylist" && item.target.param) {
    return browseMenuItems({ type: "playlist", browseId: item.target.param, title: item.title, subtitle: item.subtitle ?? "", thumb: item.thumb });
  }
  return sourceMenuItems(item.title, item.subtitle ?? "", item.thumb, item.source);
}

export function HomeFeature({ item }: { item: FeaturedItem }) {
  const navigate = useNavigation(state => state.navigate);
  const menu = () => featureMenu(item);
  return <section className="home-feature" aria-label="Featured recommendation" onContextMenu={(event) => openMenuAtPointer(event, menu)}>
    <button type="button" onClick={() => navigate(item.target)} onKeyDown={(event) => void openMenuFromKey(event, menu)} className="home-feature-open">
      {item.thumb && <img loading="lazy" decoding="async" src={item.thumb} alt="" className="home-feature-art" />}
      <span className="home-feature-copy"><span className="home-eyebrow">Picked for you</span><span className="home-feature-title">{item.title}</span>{item.subtitle && <span className="home-feature-subtitle">{item.subtitle}</span>}</span>
    </button><PlayRound onClick={() => void startPlaySource(item.source)} />
  </section>;
}
