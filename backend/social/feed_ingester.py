"""Public social media, RSS, and agency notices feed ingester."""
import feedparser
import aiohttp
import dateutil.parser
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.config import settings
from backend.core.constants import SourceType, ObservationStatus
from backend.core.provenance import calculate_sha256
from backend.models.models import SocialPost, Evidence, Observation, generate_uuid


class PublicFeedIngester:
    @staticmethod
    async def fetch_rss_feed(feed_url: str) -> List[Dict[str, Any]]:
        """
        Fetch and parse public RSS / Atom news feeds or official public agency feeds.
        """
        feed = feedparser.parse(feed_url)
        posts = []
        for entry in feed.entries:
            content = entry.get("summary") or entry.get("description") or entry.get("title") or ""
            pub_time = dateutil.parser.parse(entry.published) if "published" in entry else datetime.now(timezone.utc)
            if pub_time.tzinfo is None:
                pub_time = pub_time.replace(tzinfo=timezone.utc)

            link = entry.get("link", "")
            title = entry.get("title", "Public Advisory")
            author = entry.get("author", feed.feed.get("title", "News Agency"))

            posts.append({
                "platform": "RSS_NEWS",
                "external_post_id": entry.get("id") or link or generate_uuid("RSS"),
                "author_reference": author,
                "created_at": pub_time,
                "title": title,
                "content": f"{title}\n\n{content}",
                "public_url_reference": link,
                "media_urls": []
            })
        return posts

    @staticmethod
    async def fetch_mastodon_public_tag(tag: str, instance_url: Optional[str] = None) -> List[Dict[str, Any]]:
        """
        Fetch public posts from Mastodon instance using official public API without private scraping.
        """
        instance = (instance_url or settings.MASTODON_INSTANCE).rstrip("/")
        api_url = f"{instance}/api/v1/timelines/tag/{tag}"

        posts = []
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(api_url, timeout=10) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        for item in data:
                            content_html = item.get("content", "")
                            # Clean basic HTML tags
                            import re
                            clean_text = re.sub(r'<[^>]+>', '', content_html)
                            created_time = dateutil.parser.parse(item["created_at"])

                            posts.append({
                                "platform": "MASTODON",
                                "external_post_id": str(item.get("id")),
                                "author_reference": item.get("account", {}).get("acct", "Anonymous"),
                                "created_at": created_time,
                                "content": clean_text,
                                "public_url_reference": item.get("url"),
                                "media_urls": [m.get("url") for m in item.get("media_attachments", []) if m.get("url")]
                            })
        except Exception:
            # If network is offline or unconfigured, return empty list (no synthetic mock)
            return []

        return posts

    @classmethod
    async def process_and_store_post(
        cls,
        db: AsyncSession,
        evidence: Evidence,
        post_data: Dict[str, Any],
        mentioned_place: Optional[str] = None,
        location_precision: str = "NONE",
        place_latitude: Optional[float] = None,
        place_longitude: Optional[float] = None
    ) -> SocialPost:
        """
        Store authentic public post with content hash and create derived Observation if location is explicitly mentioned.
        """
        content_hash = calculate_sha256(post_data["content"].encode("utf-8"))

        post = SocialPost(
            evidence_id=evidence.evidence_id,
            case_id=evidence.case_id,
            platform=post_data["platform"],
            external_post_id=post_data.get("external_post_id"),
            author_reference=post_data.get("author_reference"),
            created_at=post_data["created_at"],
            content=post_data["content"],
            media_urls=post_data.get("media_urls", []),
            public_url_reference=post_data.get("public_url_reference"),
            retrieved_at=datetime.now(timezone.utc),
            mentioned_place=mentioned_place,
            location_precision=location_precision,
            latitude=place_latitude,
            longitude=place_longitude,
            source_hash=content_hash
        )
        db.add(post)

        if mentioned_place:
            obs = Observation(
                case_id=evidence.case_id,
                source_type=SourceType.SOCIAL.value,
                source_id=post_data["platform"],
                evidence_id=evidence.evidence_id,
                event_type="PUBLIC_POST_MENTION",
                timestamp_start=post_data["created_at"],
                timestamp_end=post_data["created_at"],
                time_uncertainty_seconds=600.0,
                latitude=place_latitude,
                longitude=place_longitude,
                spatial_uncertainty_meters=5000.0 if location_precision == "CITY" else 500.0,
                description=f"Public notice/post mentioning '{mentioned_place}' (Precision: {location_precision}). Source: {post_data['author_reference']}.",
                confidence=0.60,
                source_reliability=0.75,
                status=ObservationStatus.DERIVED.value,
                human_verified=False,
                raw_metadata={"url": post_data.get("public_url_reference")}
            )
            db.add(obs)

        await db.commit()
        await db.refresh(post)
        return post
