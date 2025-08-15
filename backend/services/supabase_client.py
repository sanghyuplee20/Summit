import os
from supabase import create_client, Client
import dotenv

dotenv.load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://vdsembylkzdexfanjatb.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "secret-key")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
