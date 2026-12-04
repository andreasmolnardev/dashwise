export type MaterialSymbol = { name: string; category: string; keywords: string[] };

// Curated from Material Symbols Rounded. Names are font ligatures; categories and
// keywords are deliberately human-readable so the picker can group and search them.
const groups: Record<string, string> = {
  Actions: "add add_circle remove remove_circle close check check_circle cancel done done_all delete delete_forever edit edit_note save search manage_search filter_list sort refresh sync more_horiz more_vert menu open_in_new launch download upload file_download file_upload content_copy content_paste cut undo redo share link link_off visibility visibility_off favorite favorite_border star star_border thumb_up thumb_down push_pin flag bookmark print lock lock_open key settings tune build construction power_settings_new restart_alt history schedule alarm timer",
  Navigation: "home dashboard apps grid_view view_list view_module view_compact view_cozy arrow_back arrow_forward arrow_upward arrow_downward arrow_back_ios arrow_forward_ios chevron_left chevron_right expand_less expand_more unfold_less unfold_more first_page last_page north south east west navigation explore map near_me location_on place public language travel_explore route signpost",
  Content: "folder folder_open create_new_folder folder_shared description article note notes sticky_note_2 task checklist list list_alt inventory_2 archive unarchive inbox draft attach_file attachment image photo photo_library collections wallpaper movie video_library music_note audio_file library_music play_arrow pause stop skip_next skip_previous fast_forward fast_rewind volume_up volume_down volume_off mic mic_off videocam videocam_off camera_alt screenshot monitor heart_plus",
  Communication: "mail email mark_email_read chat chat_bubble forum sms notifications notifications_active notifications_off campaign announcement contact_support support_agent call call_end contacts person person_add person_remove group groups account_circle badge alternate_email send reply reply_all forward rss_feed wifi tethering bluetooth cast",
  Devices: "computer desktop_windows laptop tablet smartphone devices keyboard mouse memory developer_board storage dns database hard_drive router settings_input_antenna device_hub hub cloud cloud_done cloud_off cloud_upload cloud_download backup security shield verified vpn_key terminal code data_object api integration_instructions extension web browser_updated",
  Dashboard: "monitoring analytics query_stats insights bar_chart pie_chart show_chart stacked_line_chart table_chart speed gauge database settings_applications widgets category space_dashboard dashboard_customize view_quilt calendar_month today event event_available update pending error warning info help check_circle_outline offline_bolt bolt lightbulb light_mode dark_mode contrast palette format_color_fill gradient opacity",
  Home: "house apartment business domain domain_add garage door_front door_open window roof bed bedroom_parent bathroom bathtub shower kitchen cooking dining local_cafe local_pizza chair weekend table_restaurant living room_service cleaning_services vacuum sensor_door thermostat device_thermostat ac_unit heat_pump water_drop air mode_fan outlet energy_savings_leaf solar_power",
  Nature: "sunny partly_cloudy_day cloudy cloud rainy rainy_heavy thunderstorm weather_snowy foggy humidity_mid airwave forest park eco pets pest_control grass nature landscape terrain water waves tsunami earthquake volcano",
  People: "person_outline accessibility accessibility_new face sentiment_satisfied sentiment_neutral sentiment_dissatisfied mood psychology health_and_safety medical_services medication emergency fitness_center directions_run directions_walk sports_esports sports_soccer school work engineering admin_panel_settings manage_accounts account_tree",
  Transport: "directions_car electric_car local_shipping flight train subway directions_bus directions_bike two_wheeler parking local_gas_station ev_station traffic commute luggage flight_takeoff flight_land",
  Finance: "payments credit_card account_balance account_balance_wallet savings currency_exchange receipt receipt_long shopping_cart shopping_bag storefront store sell loyalty paid price_check barcode_scanner qr_code qr_code_scanner",
};

const aliases: Record<string, string[]> = {
  home: ["house", "start"], settings: ["preferences", "configuration", "gear"],
  delete: ["trash", "remove"], search: ["find", "magnify"], favorite: ["heart", "like"],
  cloud: ["server", "hosting"], dns: ["server", "network"], storage: ["disk", "server"],
  dashboard: ["overview", "home"], monitoring: ["metrics", "statistics"],
  light_mode: ["sun", "brightness"], dark_mode: ["moon", "night"],
  person: ["user", "account"], group: ["users", "people"], mail: ["email", "envelope"],
};

export const materialSymbols: readonly MaterialSymbol[] = Object.entries(groups).flatMap(([category, names]) =>
  names.split(" ").map((name) => ({ name, category, keywords: [...name.split("_"), ...(aliases[name] ?? [])] }))
).filter((icon, index, all) => all.findIndex((other) => other.name === icon.name) === index);

/** Case-insensitive, multiword search across names, categories, and keywords. */
export function searchMaterialSymbols(query: string): MaterialSymbol[] {
  const terms = query.toLowerCase().trim().split(/[\s_-]+/).filter(Boolean);
  return materialSymbols.filter((icon) => {
    const haystack = `${icon.name.replace(/_/g, " ")} ${icon.category} ${icon.keywords.join(" ")}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
