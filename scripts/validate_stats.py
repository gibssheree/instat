import json
import os

def count_entries(file_path, list_key=None):
    if not os.path.exists(file_path):
        return "File not found"
    
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
            
        if isinstance(data, list):
            return len(data)
        elif isinstance(data, dict):
            if list_key and list_key in data:
                return len(data[list_key])
            # Try to guess standard keys
            for key in ['include', 'relationships_following', 'string_list_data']:
                if key in data:
                    return len(data[key])
            # Fallback for likes/comments/saved
            if 'likes_media_likes' in data: return len(data['likes_media_likes'])
            if 'saved_saved_media' in data: return len(data['saved_saved_media'])
            if 'string_map_data' in data: return len(data) # Sometimes it's a dict
            return len(data)
    except Exception as e:
        return f"Error: {e}"

# Dynamic base path resolving to data/sources relative to script location
script_dir = os.path.dirname(os.path.abspath(__file__))
base_path = os.path.abspath(os.path.join(script_dir, '..', 'data', 'sources'))

files_to_check = {
    'Followers': (os.path.join(base_path, 'connections', 'followers_and_following', 'followers_1.json'), None),
    'Following': (os.path.join(base_path, 'connections', 'followers_and_following', 'following.json'), 'relationships_following'),
    'Saved Posts': (os.path.join(base_path, 'your_instagram_activity', 'saved', 'saved_posts.json'), 'saved_saved_media'),
    'Like Posts': (os.path.join(base_path, 'your_instagram_activity', 'likes', 'liked_posts.json'), 'likes_media_likes'),
    'Post Comments': (os.path.join(base_path, 'your_instagram_activity', 'comments', 'post_comments_1.json'), None),
    'Reels Comments': (os.path.join(base_path, 'your_instagram_activity', 'comments', 'reels_comments.json'), 'comments_reels_comments')
}

print("--- Source Data Counts ---")
for name, (path, key) in files_to_check.items():
    count = count_entries(path, key)
    print(f"{name}: {count}")
