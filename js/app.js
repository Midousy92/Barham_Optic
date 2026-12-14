const menu = document.getElementById('menu-bar');
const navigation = document.getElementById('navigation');

if (menu && navigation) {
    // Toggle the burger menu
    menu.addEventListener('click', () => {
        menu.classList.toggle('bx-x');
        navigation.classList.toggle('active');
    });

    // Close navbar when a link is clicked
    const navLinks = document.querySelectorAll('#navigation a');
    navLinks.forEach((link) => {
        link.addEventListener('click', () => {
            menu.classList.remove('bx-x');
            navigation.classList.remove('active');
        });
    });
}
