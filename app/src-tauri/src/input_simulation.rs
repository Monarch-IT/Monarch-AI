// MOCKED INPUT SIMULATOR TO PREVENT C-LINKAGE CRASH
pub struct InputSimulator;

impl InputSimulator {
    pub fn type_text(_text: &str) {
        println!("MOCK: Typing text");
    }

    pub fn press_enter() {
        println!("MOCK: Pressing Enter");
    }

    pub fn press_key(_key: &str) {
        println!("MOCK: Pressing key: {}", _key);
    }
}
