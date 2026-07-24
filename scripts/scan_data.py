#!/usr/bin/env python3
"""
Instagram Data Scanner
Scans all data files and generates statistics for the dashboard
"""

import json
import os
from pathlib import Path
from collections import defaultdict, Counter
from datetime import datetime

ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / 'data'
SOURCES_DIR = DATA_DIR / 'sources'
APP_DIR = ROOT_DIR / 'app'
OUTPUT_FILE = DATA_DIR / 'data_stats.json'

def scan_media_files(sources_dir, app_dir):
    """Scan media folder and count files by type and location"""
    media_data = {
        'stories': [],
        'archived_posts': [],
        'profile': [],
        'by_type': defaultdict(int),
        'by_folder': defaultdict(int),
        'total': 0
    }
    
    media_path = sources_dir / 'media'
    if not media_path.exists():
        return media_data
    
    for root, dirs, files in os.walk(media_path):
        for file in files:
            file_path = Path(root) / file
            rel_path = os.path.relpath(file_path, app_dir)
            ext = file_path.suffix.lower()
            
            media_data['total'] += 1
            media_data['by_type'][ext] += 1
            
            # Categorize by section
            if 'stories' in str(file_path):
                media_data['stories'].append({
                    'path': str(rel_path).replace('\\', '/'),
                    'name': file,
                    'ext': ext,
                    'size': file_path.stat().st_size
                })
            elif 'archived_posts' in str(file_path):
                media_data['archived_posts'].append({
                    'path': str(rel_path).replace('\\', '/'),
                    'name': file,
                    'ext': ext,
                    'size': file_path.stat().st_size
                })
            elif 'profile' in str(file_path):
                media_data['profile'].append({
                    'path': str(rel_path).replace('\\', '/'),
                    'name': file,
                    'ext': ext,
                    'size': file_path.stat().st_size
                })
    
    # Convert defaultdict to regular dict for JSON serialization
    media_data['by_type'] = dict(media_data['by_type'])
    media_data['by_folder'] = dict(media_data['by_folder'])
    
    return media_data

def count_json_items(file_path):
    """Count items in a JSON file"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
            
        if isinstance(data, list):
            return len(data)
        elif isinstance(data, dict):
            # Check for common Instagram data structures
            for key in ['impressions_history_ads_seen', 'impressions_history_posts_seen', 
                       'impressions_history_videos_watched', 'story_activities_story_likes',
                       'story_activities_polls', 'story_activities_questions', 
                       'saved_saved_media', 'likes_media_likes', 
                       'checkout_saved_recently_viewed_products']:
                if key in data:
                    return len(data[key])
        return 0
    except Exception as e:
        print(f"Error reading {file_path}: {e}")
        return 0

def scan_all_data():
    """Scan all Instagram data and generate statistics"""
    stats = {
        'scan_date': datetime.now().isoformat(),
        'connections': {},
        'activity': {},
        'shopping': {},
        'media': {},
        'messages': {},
        'story_interactions': {}
    }
    
    # Connections
    print("Scanning connections...")
    followers_path = SOURCES_DIR / 'connections/followers_and_following/followers_1.json'
    following_path = SOURCES_DIR / 'connections/followers_and_following/following.json'
    
    stats['connections']['followers'] = count_json_items(followers_path) if followers_path.exists() else 0
    stats['connections']['following'] = count_json_items(following_path) if following_path.exists() else 0
    stats['connections']['ratio'] = round(stats['connections']['followers'] / max(1, stats['connections']['following']), 2)
    
    # Activity
    print("Scanning activity...")
    stats['activity']['ads_viewed'] = count_json_items(SOURCES_DIR / 'ads_information/ads_and_topics/ads_viewed.json')
    stats['activity']['posts_viewed'] = count_json_items(SOURCES_DIR / 'ads_information/ads_and_topics/posts_viewed.json')
    stats['activity']['videos_watched'] = count_json_items(SOURCES_DIR / 'ads_information/ads_and_topics/videos_watched.json')
    
    # Story interactions
    print("Scanning story interactions...")
    stats['story_interactions']['likes'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/story_interactions/story_likes.json')
    stats['story_interactions']['polls'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/story_interactions/polls.json')
    stats['story_interactions']['questions'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/story_interactions/questions.json')
    stats['story_interactions']['emoji_sliders'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/story_interactions/emoji_sliders.json')
    stats['story_interactions']['quizzes'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/story_interactions/quizzes.json')
    
    # Shopping
    print("Scanning shopping data...")
    stats['shopping']['saved_posts'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/saved/saved_posts.json')
    stats['shopping']['liked_posts'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/likes/liked_posts.json')
    stats['shopping']['recently_viewed'] = count_json_items(SOURCES_DIR / 'your_instagram_activity/shopping/recently_viewed_items.json')
    
    # Media
    print("Scanning media files...")
    stats['media'] = scan_media_files(SOURCES_DIR, APP_DIR)
    
    # Messages
    print("Scanning messages...")
    inbox_path = SOURCES_DIR / 'your_instagram_activity/messages/inbox'
    requests_path = SOURCES_DIR / 'your_instagram_activity/messages/message_requests'
    
    stats['messages']['inbox_threads'] = len(list(inbox_path.iterdir())) if inbox_path.exists() else 0
    stats['messages']['message_requests'] = len(list(requests_path.iterdir())) if requests_path.exists() else 0
    
    # Calculate totals
    stats['totals'] = {
        'activity_views': stats['activity']['ads_viewed'] + stats['activity']['posts_viewed'] + stats['activity']['videos_watched'],
        'story_interactions': sum(stats['story_interactions'].values()),
        'media_items': stats['media']['total'],
        'message_threads': stats['messages']['inbox_threads'] + stats['messages']['message_requests']
    }
    
    return stats

def main():
    print("Instagram Data Scanner")
    print("=" * 50)
    
    stats = scan_all_data()
    
    # Save to JSON file
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    output_file = OUTPUT_FILE
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(stats, f, indent=2, ensure_ascii=False)
    
    print(f"\n[OK] Statistics saved to {output_file}")
    print("\nSummary:")
    print(f"  Followers: {stats['connections']['followers']}")
    print(f"  Following: {stats['connections']['following']}")
    print(f"  Ads viewed: {stats['activity']['ads_viewed']}")
    print(f"  Posts viewed: {stats['activity']['posts_viewed']}")
    print(f"  Videos watched: {stats['activity']['videos_watched']}")
    print(f"  Story likes: {stats['story_interactions']['likes']}")
    print(f"  Saved posts: {stats['shopping']['saved_posts']}")
    print(f"  Liked posts: {stats['shopping']['liked_posts']}")
    print(f"  Media files: {stats['media']['total']}")
    print(f"    - Stories: {len(stats['media']['stories'])}")
    print(f"    - Archived: {len(stats['media']['archived_posts'])}")
    print(f"    - Profile: {len(stats['media']['profile'])}")
    print(f"  Message threads: {stats['messages']['inbox_threads']}")
    print(f"\nFile types:")
    for ext, count in sorted(stats['media']['by_type'].items()):
        print(f"    {ext}: {count}")

if __name__ == '__main__':
    main()
