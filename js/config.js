/* storming: which database to use.
   The site always opens as the demo with sample people (saved only in this browser).
   With these filled in, adding ?live to the address opens the real database: see SETUP.md.
   The anon key is meant to be public; the database's own rules protect the data.
   Never put the service_role key here. */
window.STORMING_CONFIG = {
  supabaseUrl: 'https://mjuzhypabbwmzgwlpigs.supabase.co',
  supabaseAnonKey: 'sb_publishable_CEHAh1aJoQdmAkFYNtmgAw_9o7IEX80'
};
