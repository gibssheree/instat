import json
import os
import sys

def find_non_followers():
    """
    Finds users who you follow but who do not follow you back.
    Reads from standard Instagram export files.
    """
    
    # Define paths
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    followers_path = os.path.join(base_dir, 'data', 'sources', 'connections', 'followers_and_following', 'followers_1.json')
    following_path = os.path.join(base_dir, 'data', 'sources', 'connections', 'followers_and_following', 'following.json')
    output_path = os.path.join(base_dir, 'data', 'generated', 'non_followers.json')
    
    # Ensure generated directory exists
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    print("--- Instagram Non-Follower Finder ---")
    
    # Load Followers
    try:
        with open(followers_path, 'r', encoding='utf-8') as f:
            followers_data = json.load(f)
            # Followers structure is usually a list of objects with "string_list_data" -> "value" (username)
            # But based on standard export, it might be roughly:
            # [ { "string_list_data": [ { "href": "...", "value": "username", "timestamp": ... } ] } ]
            
            followers_set = set()
            for item in followers_data:
                if 'string_list_data' in item and item['string_list_data']:
                    username = item['string_list_data'][0]['value']
                    followers_set.add(username)
            
        print(f"Loaded {len(followers_set)} followers.")
        
    except FileNotFoundError:
        print(f"Error: Could not find followers file at {followers_path}")
        return
    except Exception as e:
        print(f"Error reading followers file: {e}")
        return

    # Load Following
    try:
        with open(following_path, 'r', encoding='utf-8') as f:
            following_data = json.load(f)
            # Following structure: { "relationships_following": [ ... ] } OR just a list similar to followers
            # Let's inspect the structure. Often it's wrapped in a key.
            
            following_list = []
            if isinstance(following_data, dict) and 'relationships_following' in following_data:
                 following_list = following_data['relationships_following']
            elif isinstance(following_data, list):
                following_list = following_data
            
            following_map = {} # Map username to full object so we can use it later
            
            for item in following_list:
                # Based on inspection, following list items have 'title' as username
                if 'title' in item:
                     username = item['title']
                     following_map[username] = item
                elif 'string_list_data' in item and item['string_list_data']:
                    username = item['string_list_data'][0]['value']
                    following_map[username] = item

        print(f"Loaded {len(following_map)} following.")
        
    except FileNotFoundError:
        print(f"Error: Could not find following file at {following_path}")
        return
    except Exception as e:
        print(f"Error reading following file: {e}")
        return

    # Find non-followers (People I follow but not in my followers list)
    non_followers_usernames = [u for u in following_map.keys() if u not in followers_set]
    non_followers_data = [following_map[u] for u in non_followers_usernames]
    
    print(f"Found {len(non_followers_data)} users who do not follow you back.")
    
    # Save to file
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(non_followers_data, f, indent=2)
        
    print(f"Successfully saved list to {output_path}")

if __name__ == "__main__":
    find_non_followers()
