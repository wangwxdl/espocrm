define('custom:controllers/handan-harness', ['controller'], function (Controller) {
    return class extends Controller {
        defaultAction = 'index';

        actionIndex() {
            this.main('custom:views/handan-harness', {}, view => view.render());
        }
    };
});
