import * as assert from 'assert';
import { Diagram } from '../src/plantuml/diagram/diagram';
import { PlantumlServer } from '../src/plantuml/renders/plantumlServer';
import { HTTPError, HTTPErrorType } from '../src/plantuml/renders/httpErrors';

suite('PlantUML server renderer', () => {
    test('map POST fallback does not disable SVG POST', async () => {
        let requests: string[] = [];
        let request = async (
            method: string,
            _server: string,
            _diagram: Diagram,
            format: string,
            _index: number,
            _savePath?: string
        ): Promise<Buffer> => {
            requests.push(`${method} ${format}`);
            if (method === "POST" && format === "map") {
                throw new HTTPError(
                    new Error("405 Method Not Allowed"),
                    HTTPErrorType.ResponeError,
                    405
                );
            }
            return Buffer.from(format);
        };
        let renderer = new PlantumlServer(request, () => "http://plantuml.test");
        let diagram = <Diagram><unknown>{
            pageCount: 1,
            parentUri: undefined,
        };

        await Promise.all([
            renderer.render(diagram, "svg", "").promise,
            renderer.getMapData(diagram, "").promise,
        ]);
        await renderer.render(diagram, "svg", "").promise;

        assert.deepStrictEqual(requests, [
            "POST svg",
            "POST map",
            "GET map",
            "POST svg",
        ]);
    });
});
