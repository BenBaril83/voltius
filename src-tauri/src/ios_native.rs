//! Native iOS bits the WebView cannot do itself: haptic feedback, the system share
//! sheet for files and hardware keyboard detection. They call UIKit and GameController
//! through the Objective-C runtime, on the main thread. Elsewhere the commands are
//! no-ops that report `false`, so the frontend can call them unconditionally.

#[cfg(target_os = "ios")]
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::AppHandle;
#[cfg(target_os = "ios")]
use tauri::Manager;

/// Play one of the `HapticKind`s of src/lib/haptics.ts. False when unsupported.
#[tauri::command]
pub fn haptic_perform(app: AppHandle, kind: String) -> bool {
    #[cfg(target_os = "ios")]
    {
        app.run_on_main_thread(move || imp::haptic(&kind)).is_ok()
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (app, kind);
        false
    }
}

/// Open the share sheet for local files (absolute paths). False when unsupported.
#[tauri::command]
pub fn share_files_native(app: AppHandle, paths: Vec<String>) -> bool {
    #[cfg(target_os = "ios")]
    {
        if paths.is_empty() {
            return false;
        }
        app.run_on_main_thread(move || imp::share_files(&paths))
            .is_ok()
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (app, paths);
        false
    }
}

/// Hide the bar iOS shows above the keyboard for web inputs (previous / next /
/// done). The terminal has its own extra-keys row right there, and the bar
/// pushes it up. Same trick as Capacitor's Keyboard plugin: WKContentView's
/// `inputAccessoryView` returns nil. Call once, on the main thread.
#[cfg(target_os = "ios")]
pub fn hide_keyboard_accessory_bar() {
    use std::ffi::{c_char, c_void};

    extern "C" {
        fn objc_getClass(name: *const c_char) -> *mut c_void;
        fn sel_registerName(name: *const c_char) -> *const c_void;
        fn class_replaceMethod(
            cls: *mut c_void,
            name: *const c_void,
            imp: *const c_void,
            types: *const c_char,
        ) -> *const c_void;
    }

    extern "C" fn no_accessory(_this: *mut c_void, _cmd: *const c_void) -> *mut c_void {
        std::ptr::null_mut()
    }

    unsafe {
        let cls = objc_getClass(c"WKContentView".as_ptr());
        if cls.is_null() {
            log::warn!("WKContentView not found: keyboard accessory bar stays");
            return;
        }
        let sel = sel_registerName(c"inputAccessoryView".as_ptr());
        class_replaceMethod(cls, sel, no_accessory as *const c_void, c"@@:".as_ptr());
    }
}

#[cfg(target_os = "ios")]
static HARDWARE_KEYBOARD: AtomicBool = AtomicBool::new(false);

/// `data-hw-keyboard` on <html> while a hardware keyboard is attached, the flag
/// TerminalKeyboard.kt sets on Android: the page swaps the extra-keys row for the
/// drawer button. Call once, on the main thread.
#[cfg(target_os = "ios")]
pub fn watch_hardware_keyboard(app: AppHandle) {
    HARDWARE_KEYBOARD.store(imp::keyboard_attached(), Ordering::Relaxed);
    imp::observe_keyboard(move |attached| {
        HARDWARE_KEYBOARD.store(attached, Ordering::Relaxed);
        reflect_hardware_keyboard(&app);
    });
}

/// Puts the current state on the page. A reload starts from a bare <html>, so
/// every finished page load calls this too.
#[cfg(target_os = "ios")]
pub fn reflect_hardware_keyboard(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let attached = HARDWARE_KEYBOARD.load(Ordering::Relaxed);
    let js = format!("document.documentElement.toggleAttribute('data-hw-keyboard',{attached})");
    if let Err(e) = window.eval(&js) {
        log::warn!("hardware keyboard state not delivered: {e}");
    }
}

#[cfg(target_os = "ios")]
mod imp {
    use block2::{Block, RcBlock};
    use objc2::encode::{Encode, Encoding};
    use objc2::msg_send;
    use objc2::rc::{Allocated, Retained};
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2_foundation::{
        NSArray, NSNotification, NSNotificationCenter, NSOperationQueue, NSString,
    };
    use std::ptr::NonNull;

    // Xcode links libapp.a without these flags: tauri.ios.conf.json lists the framework too.
    #[link(name = "GameController", kind = "framework")]
    extern "C" {
        static GCKeyboardDidConnectNotification: &'static NSString;
        static GCKeyboardDidDisconnectNotification: &'static NSString;
    }

    // UIImpactFeedbackStyle / UINotificationFeedbackType raw values.
    const IMPACT_LIGHT: isize = 0;
    const IMPACT_MEDIUM: isize = 1;
    const IMPACT_RIGID: isize = 4;
    const NOTIFY_SUCCESS: isize = 0;
    const NOTIFY_ERROR: isize = 2;

    enum Feedback {
        Impact(isize),
        Notification(isize),
        Selection,
    }

    fn feedback_for(kind: &str) -> Option<Feedback> {
        Some(match kind {
            "key" => Feedback::Impact(IMPACT_LIGHT),
            "tick" | "toggleOn" | "toggleOff" => Feedback::Selection,
            "press" => Feedback::Impact(IMPACT_MEDIUM),
            "gesture" => Feedback::Impact(IMPACT_RIGID),
            "confirm" => Feedback::Notification(NOTIFY_SUCCESS),
            "reject" => Feedback::Notification(NOTIFY_ERROR),
            _ => return None,
        })
    }

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGPoint {
        x: f64,
        y: f64,
    }

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGSize {
        width: f64,
        height: f64,
    }

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGRect {
        origin: CGPoint,
        size: CGSize,
    }

    // CGFloat is f64 on every 64-bit iOS device and simulator.
    unsafe impl Encode for CGPoint {
        const ENCODING: Encoding = Encoding::Struct("CGPoint", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for CGSize {
        const ENCODING: Encoding = Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for CGRect {
        const ENCODING: Encoding =
            Encoding::Struct("CGRect", &[CGPoint::ENCODING, CGSize::ENCODING]);
    }

    fn class(name: &std::ffi::CStr) -> Option<&'static AnyClass> {
        AnyClass::get(name)
    }

    pub fn haptic(kind: &str) {
        let Some(feedback) = feedback_for(kind) else {
            return;
        };
        unsafe {
            match feedback {
                Feedback::Impact(style) => {
                    let Some(cls) = class(c"UIImpactFeedbackGenerator") else {
                        return;
                    };
                    let obj: Allocated<AnyObject> = msg_send![cls, alloc];
                    let generator: Retained<AnyObject> = msg_send![obj, initWithStyle: style];
                    let _: () = msg_send![&*generator, impactOccurred];
                }
                Feedback::Notification(kind) => {
                    let Some(cls) = class(c"UINotificationFeedbackGenerator") else {
                        return;
                    };
                    let generator: Retained<AnyObject> = msg_send![cls, new];
                    let _: () = msg_send![&*generator, notificationOccurred: kind];
                }
                Feedback::Selection => {
                    let Some(cls) = class(c"UISelectionFeedbackGenerator") else {
                        return;
                    };
                    let generator: Retained<AnyObject> = msg_send![cls, new];
                    let _: () = msg_send![&*generator, selectionChanged];
                }
            }
        }
    }

    /// The view controller currently on top, to present the share sheet from.
    unsafe fn top_view_controller() -> Option<*mut AnyObject> {
        let app_cls = class(c"UIApplication")?;
        let app: *mut AnyObject = msg_send![app_cls, sharedApplication];
        if app.is_null() {
            return None;
        }
        let mut window: *mut AnyObject = msg_send![app, keyWindow];
        if window.is_null() {
            let windows: *mut AnyObject = msg_send![app, windows];
            if windows.is_null() {
                return None;
            }
            window = msg_send![windows, firstObject];
        }
        if window.is_null() {
            return None;
        }
        let mut top: *mut AnyObject = msg_send![window, rootViewController];
        if top.is_null() {
            return None;
        }
        loop {
            let presented: *mut AnyObject = msg_send![top, presentedViewController];
            if presented.is_null() {
                break;
            }
            top = presented;
        }
        Some(top)
    }

    pub fn share_files(paths: &[String]) {
        unsafe {
            let (Some(url_cls), Some(sheet_cls)) =
                (class(c"NSURL"), class(c"UIActivityViewController"))
            else {
                return;
            };
            let urls: Vec<Retained<AnyObject>> = paths
                .iter()
                .filter_map(|p| {
                    let path = NSString::from_str(p);
                    let url: Option<Retained<AnyObject>> =
                        msg_send![url_cls, fileURLWithPath: &*path];
                    url
                })
                .collect();
            if urls.is_empty() {
                return;
            }
            let items = NSArray::from_retained_slice(&urls);
            let Some(top) = top_view_controller() else {
                return;
            };
            let obj: Allocated<AnyObject> = msg_send![sheet_cls, alloc];
            let sheet: Retained<AnyObject> = msg_send![
                obj,
                initWithActivityItems: &*items,
                applicationActivities: std::ptr::null::<NSArray<AnyObject>>()
            ];
            // iPad shows the sheet as a popover, which needs an anchor: the middle of the
            // screen, without an arrow, since the button that asked is in the WebView.
            let popover: *mut AnyObject = msg_send![&*sheet, popoverPresentationController];
            if !popover.is_null() {
                let view: *mut AnyObject = msg_send![top, view];
                let _: () = msg_send![popover, setSourceView: view];
                if !view.is_null() {
                    let bounds: CGRect = msg_send![view, bounds];
                    let center = CGRect {
                        origin: CGPoint {
                            x: bounds.origin.x + bounds.size.width / 2.0,
                            y: bounds.origin.y + bounds.size.height / 2.0,
                        },
                        size: CGSize {
                            width: 0.0,
                            height: 0.0,
                        },
                    };
                    let _: () = msg_send![popover, setSourceRect: center];
                    // UIPopoverArrowDirection: none.
                    let _: () = msg_send![popover, setPermittedArrowDirections: 0usize];
                }
            }
            let _: () = msg_send![
                top,
                presentViewController: &*sheet,
                animated: true,
                completion: None::<&Block<dyn Fn()>>
            ];
        }
    }

    pub fn keyboard_attached() -> bool {
        let Some(cls) = class(c"GCKeyboard") else {
            return false;
        };
        let keyboard: *mut AnyObject = unsafe { msg_send![cls, coalescedKeyboard] };
        !keyboard.is_null()
    }

    /// `changed` runs on the main queue when the first keyboard connects and when the
    /// last one goes: GameController posts these for the coalesced keyboard.
    pub fn observe_keyboard(changed: impl Fn(bool) + Clone + 'static) {
        let center = NSNotificationCenter::defaultCenter();
        let queue = NSOperationQueue::mainQueue();
        let names = unsafe {
            [
                (GCKeyboardDidConnectNotification, true),
                (GCKeyboardDidDisconnectNotification, false),
            ]
        };
        for (name, attached) in names {
            let changed = changed.clone();
            let block = RcBlock::new(move |_: NonNull<NSNotification>| changed(attached));
            let token = unsafe {
                center.addObserverForName_object_queue_usingBlock(
                    Some(name),
                    None,
                    Some(&queue),
                    &block,
                )
            };
            // Observed for the life of the app.
            std::mem::forget(token);
        }
    }
}
