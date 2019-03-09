using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class moves : MonoBehaviour
{
    public float speed;
    public Rigidbody2D hero;
    public float jump;
    public bool dublejump;
    // Start is called before the first frame update
    void Start()
    {
        hero = GetComponent<Rigidbody2D> ();

    }

    // Update is called once per frame
    void Update()
    {
        if (Input.GetKey(KeyCode.RightArrow))
        {
            hero.velocity = new Vector2(speed, hero.velocity.y);
        }
        if (Input.GetKey(KeyCode.LeftArrow))
        {
            hero.velocity = new Vector2(-speed, hero.velocity.y);
        }
        if (Input.GetKeyDown(KeyCode.UpArrow))
        {

            hero.velocity = new Vector2(hero.velocity.x, jump);
        }

    }
}
